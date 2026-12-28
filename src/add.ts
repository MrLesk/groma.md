import { buildArchitectureModel, resolveParent } from './architecture-model.ts'
import { architectureElementPath } from './architecture-path.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import {
  renderArchitectureDocument,
  validateElementSource,
  writeDocument,
} from './markdown-emitter.ts'
import { addGroup, groupContext } from './group.ts'
import type { StructuralResult } from './curate.ts'
import { requireText } from './naming.ts'
import { addRelation } from './relation.ts'
import { addFlow } from './flow-authoring.ts'
import { freeId } from './record-ids.ts'
import type { ArchitectureElement } from './types.ts'

/** The declaration made by the add command or a pane on the live map. */
export interface AddInput {
  thing: string
  /** The name of the new record, or the source endpoint of a relationship. */
  name: string
  /** The internal container for a virtual component. */
  parent?: string
  /** With thing relation: the target id. */
  relation?: string
  /** With thing group: the ids of the components it lists. */
  members?: string[]
  overview?: string
  description?: string
  technology?: string
  project?: string
  steps?: string
}

type DeclaredThing = 'actor' | 'external' | 'component'

function requireThing(thing: string): DeclaredThing {
  if (thing === 'actor' || thing === 'external' || thing === 'component') return thing
  if (thing === 'system' || thing === 'container') {
    throw new Error(`a scan finds each ${thing} that exists; to plan one, write it on a draft page and send it with groma draft (groma agent-instructions draft)`)
  }
  throw new Error('thing must be actor, external, component, flow, relation or group')
}

/** The path and the content of a declared element, which follow from its kind and its parent. */
function declaredDocument(
  root: string, elements: readonly ArchitectureElement[], id: string, thing: DeclaredThing, input: AddInput,
): { destination: string; source: string } {
  const overview = requireText(input.overview, '--overview')
  if (input.technology !== undefined && thing !== 'external' && thing !== 'component') {
    throw new Error('--technology is only valid for an external system or a component')
  }
  if (input.project !== undefined && thing !== 'external') {
    throw new Error('--project is only valid for an external system')
  }
  if (input.parent !== undefined && thing !== 'component') {
    throw new Error('--parent is only valid for a component')
  }
  const kind = thing === 'external' ? 'system' : thing
  const parent = kind === 'component' ? resolveParent(elements, kind, input.parent) : undefined
  return {
    destination: architectureElementPath({
      root,
      kind,
      id,
      external: thing === 'external',
      parentSourceFilename: parent?.sourceFilename,
    }),
    source: renderArchitectureDocument({
      id,
      kind,
      parent: parent?.id,
      name: input.name,
      description: input.description,
      technology: input.technology,
      project: input.project,
      overview,
    }),
  }
}

/** Declares the elements, records and relationships people add to explain the architecture. */
export function addThing(repositoryRoot: string, input: AddInput & { thing: DeclaredThing | 'relation' | 'flow' }): Promise<string>
export function addThing(repositoryRoot: string, input: AddInput): Promise<string | StructuralResult>
export async function addThing(repositoryRoot: string, input: AddInput): Promise<string | StructuralResult> {
  if (input.thing === 'flow') return addFlow(repositoryRoot, requireText(input.name, 'name'), input)
  if (input.thing === 'relation') {
    return addRelation(repositoryRoot, {
      source: input.name,
      target: requireText(input.relation, 'target'),
      description: input.description,
      technology: input.technology,
    })
  }
  if (input.thing === 'group') {
    const records = await loadArchitecture(repositoryRoot)
    return addGroup(groupContext(repositoryRoot, records, buildArchitectureModel(records.documents)), {
      name: input.name,
      members: input.members ?? [],
      description: input.description,
      overview: input.overview,
    })
  }
  const name = requireText(input.name, 'name')
  const thing = requireThing(input.thing)
  const filesystem = GromaFileSystem.open(repositoryRoot)
  const records = await loadArchitecture(repositoryRoot)
  const model = buildArchitectureModel(records.documents)
  const id = freeId(records, model, name)
  const { destination, source } = declaredDocument(filesystem.sourceFilename(), model.elements, id, thing, input)
  if (filesystem.exists(filesystem.relative(destination))) {
    throw new Error(`architecture document already exists at ${destination}`)
  }
  await validateElementSource(records.documents, destination, source)
  await writeDocument(repositoryRoot, destination, source)
  return id
}
