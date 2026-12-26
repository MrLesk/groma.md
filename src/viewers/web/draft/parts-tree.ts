import { isDrawnId } from '../../../drafts/edit.ts'
import { marksOf, type DraftMark } from '../../../drafts/marks.ts'
import { isOnlySurface } from '../../../drafts/names.ts'
import { partsNeedingCode, progressOf, type DraftProgress } from '../../../drafts/progress.ts'
import type { AnnotatedArchitectureModel, ArchitectureDraft, PartKind } from '../../../types.ts'

/** A part as the map shows it. */
interface MapPart {
  id: string
  title: string
  kind: PartKind
  external: boolean
  /** The surface it stands on. */
  parent: string | null
}

/** A part in the tree of a draft: one that the draft names, or a surface that holds such parts. */
export interface TreePart extends MapPart {
  /** What the draft says about the part. One that exists and stays as it is has no mark. */
  mark?: DraftMark
  /** The text beside the part on the page: what a new part does, what changes about one that exists, or why it goes away. */
  note?: string
  /** The draft asked for the part, and it is discovered by now. */
  built: boolean
  /** How many of the parts inside are discovered. A draft that waits for approval has nothing to count yet. */
  progress?: DraftProgress
  inside: TreePart[]
}

/** These parts and all parts inside them, from top to bottom. */
export function flattened(parts: readonly TreePart[]): TreePart[] {
  return parts.flatMap(part => [part, ...flattened(part.inside)])
}

/** Every part of the map, in the order of the map: planned parts follow the parts that exist. */
export function partsOnMap({ elements, groups }: AnnotatedArchitectureModel, draft: ArchitectureDraft): MapPart[] {
  const plannedOn = new Map(draft.parts.flatMap(part => part.state === 'planned' ? [[part.id, part.parentId] as const] : []))
  return [
    ...groups.map(({ id, title }) => {
      // Only the draft that plans an empty group tells which container the group is in.
      const parent = elements.find(element => element.group === id)?.parent ?? plannedOn.get(id) ?? null
      return { id, title, kind: 'group' as const, external: false, parent }
    }),
    ...elements.map(({ id, title, kind, external, parent, group }) => ({ id, title, kind, external, parent: group ?? parent })),
  ]
}

/** Show the stored ID when a name could mean more than one part of the map. */
export function partLabel({ id, title }: Pick<MapPart, 'id' | 'title'>, { elements, groups }: AnnotatedArchitectureModel): string {
  const other = (part: Pick<MapPart, 'id' | 'title'>) => part.title === title && part.id !== id
  if (isDrawnId(id) || !(elements.some(other) || groups.some(other))) return title
  return `${title} (${id})`
}

/** The parts that a draft names, each inside its surface. */
function partsBySurface(draft: ArchitectureDraft, world: AnnotatedArchitectureModel): TreePart[] {
  const onMap = new Map(partsOnMap(world, draft).map(part => [part.id, part]))
  const marks = marksOf(draft, world.elements)
  const built = new Set(draft.parts.flatMap(part => part.state === 'built' ? part.id : []))
  const tree = new Map<string, TreePart>()
  const top: TreePart[] = []
  const inTree = (id: string): TreePart | undefined => {
    const shown = onMap.get(id)
    if (tree.has(id) || shown === undefined) return tree.get(id)
    const mark = marks.get(id)
    const part: TreePart = { ...shown, ...(mark === undefined ? {} : { mark }), built: built.has(id), inside: [] }
    tree.set(id, part)
    const siblings = part.parent === null ? top : inTree(part.parent)?.inside
    siblings?.push(part)
    return part
  }
  for (const named of draft.parts) {
    // A surface that the draft says nothing about comes with what stands on it.
    if (named.state === 'gone' || isOnlySurface(named)) continue
    const part = inTree(named.id)
    const note = named.state === 'planned' ? named.description : named.change
    if (part !== undefined && note !== undefined) part.note = note
  }
  const position = new Map([...onMap.keys()].map((id, index) => [id, index]))
  for (const siblings of [top, ...[...tree.values()].map(part => part.inside)]) {
    siblings.sort((left, right) => rankOf(left) - rankOf(right) || position.get(left.id)! - position.get(right.id)!)
  }
  return top
}

/** Surfaces come before what stands beside them, and people and external systems come last. */
function rankOf({ kind, external }: MapPart): number {
  if (external) return 3
  if (kind === 'actor') return 2
  return kind === 'component' ? 1 : 0
}

/** The only system tells nothing while the draft says nothing about it, so what stands on it moves up. */
function withoutPlainSystem(parts: TreePart[]): TreePart[] {
  const systems = parts.filter(part => part.kind === 'system' && !part.external)
  const [system] = systems
  if (system === undefined || systems.length > 1 || system.built || system.mark !== undefined) return parts
  return parts.flatMap(part => part === system ? system.inside : [part])
}

function addProgress(parts: readonly TreePart[], draft: ArchitectureDraft, world: AnnotatedArchitectureModel): void {
  const needingCode = new Map(partsNeedingCode(draft, world.elements).map(part => [part.id, part]))
  for (const part of flattened(parts)) {
    const progress = progressOf(flattened(part.inside).flatMap(({ id }) => needingCode.get(id) ?? []))
    if (progress.asked > 0) part.progress = progress
  }
}

/** Everything a draft names as a tree: the tree of the map with only this draft in it. */
export function draftTree(draft: ArchitectureDraft, world: AnnotatedArchitectureModel, defaultNames?: ReadonlySet<string>): TreePart[] {
  const parts = withoutPlainSystem(partsBySurface(draft, world))
  for (const part of flattened(parts)) {
    part.title = partLabel(part, world)
    if (defaultNames?.has(part.id)) part.note = part.note ? `Default name · ${part.note}` : 'Default name'
  }
  if (draft.approved) addProgress(parts, draft, world)
  return parts
}
