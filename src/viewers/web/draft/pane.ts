import { isBetween, type Ends } from '../../../drafts/edit.ts'
import { plannedFlowId } from '../../../drafts/graph.ts'
import { isOnlySurface } from '../../../drafts/names.ts'
import { draftState, partsNeedingCode } from '../../../drafts/progress.ts'
import type { AnnotatedArchitectureModel, ArchitectureDraft, DraftConnection, DraftFlow } from '../../../types.ts'
import type { FlowRef } from '../../flows.ts'
import { node, paintPaneTitle, paragraph } from '../atoms/text.ts'
import { createFlowList } from '../flow/list.ts'
import { markdownBlock } from '../markdown/render-markdown.ts'
import { approveEntries } from '../organisms/commands.ts'
import { repositoryRow } from '../organisms/record-rows.ts'
import { replaceTreeChildren } from '../organisms/sidebar-row.ts'
import { sectionHeading } from '../organisms/sidebar-section.ts'
import { isWriteViewOpen, paintWriteEntries } from '../organisms/write-view.ts'
import type { DraftWrites } from '../organisms/writes.ts'
import { draftMiniature } from './miniature.ts'
import { draftTree, partLabel } from './parts-tree.ts'
import { paintDraftTree, toggle, type Toggled } from './tree.ts'

/** The pane of a part lists its connections, so a draft starts with all of them open only while they are few. */
const FEW_CONNECTIONS = 8

/** What the pane of a draft lets a person do while reading. */
export interface DraftReading {
  /** Selects a part or a connection. */
  onSelect: (id: string) => void
  activeFlows: readonly FlowRef[]
  onToggleFlow: (flow: FlowRef) => void
}

function stateLine(draft: ArchitectureDraft, world: AnnotatedArchitectureModel, unsaved: boolean): HTMLElement {
  const line = node('div', '', 'draft-state')
  line.append(draftMiniature(draft, world.elements), node('span', unsaved ? 'Unsaved' : draftState(draft, world.elements), 'state'))
  return line
}

function linkingHint(draft: ArchitectureDraft, world: AnnotatedArchitectureModel): HTMLElement[] {
  if (!draft.approved) return []
  const pending = partsNeedingCode(draft, world.elements).find(part => part.state === 'planned')
  if (!pending) return []
  const hint = paragraph('draft-linking', 'Link scanned code with ')
  hint.append(node('code', `groma accept ${pending.id} <file-or-part-id>`))
  return [hint]
}

/** The names of the parts that are gone. They have no record any more, so nothing can be selected. */
function goneRows({ parts }: ArchitectureDraft): HTMLElement[] {
  return parts.flatMap(part => part.state === 'gone' ? [node('div', part.title, 'gone')] : [])
}

export function endsText({ source, target }: Ends, world: AnnotatedArchitectureModel): string {
  const [from, to] = [source, target].map(id => {
    const part = world.elements.find(element => element.id === id)
    return part === undefined ? id : partLabel(part, world)
  })
  return `${from} → ${to}`
}

/** One connection as a sentence. A click selects it on the map, while the map draws it. */
function connectionRow(connection: DraftConnection, world: AnnotatedArchitectureModel, onSelect: (id: string) => void): HTMLElement {
  const { description } = connection
  const relationship = world.relationships.find(isBetween(connection))
  const row = node('button', '', 'draft-row')
  row.type = 'button'
  row.disabled = relationship === undefined
  row.append(node('span', endsText(connection, world), 'name'))
  if (description !== '') row.append(node('span', description, 'note'))
  if (relationship !== undefined) row.addEventListener('click', () => onSelect(relationship.id))
  return row
}

/** The row of a flow that the map cannot draw: it names the connection that went away since the page was written. */
function undrawnFlowRow({ title, steps }: DraftFlow, world: AnnotatedArchitectureModel): HTMLElement[] {
  const missing = steps.find(step => !world.relationships.some(isBetween(step)))
  if (missing === undefined) return []
  const row = node('div', '', 'draft-row')
  row.append(node('span', title, 'name'), node('span', `The map has no connection ${endsText(missing, world)}`, 'note'))
  return [row]
}

/** The pane of a draft: what it is for, how far it is, its parts by place, its connections and its flows. */
export function createDraftPane() {
  let draftId: string | undefined
  let toggledSections: Toggled = new Set()
  let toggledParts: Toggled = new Set()
  const flowList = createFlowList()

  /** A titled list that a person can fold. */
  function section(name: string, count: number, startsOpen: boolean, rows: readonly HTMLElement[]): HTMLElement {
    const host = node('div')
    const list = node('div')
    list.append(...rows)
    const paint = (): void => {
      const isOpen = startsOpen !== toggledSections.has(name)
      list.hidden = !isOpen
      replaceTreeChildren(host, sectionHeading(`${name} (${count})`, isOpen, () => { toggle(toggledSections, name); paint() }), list)
    }
    paint()
    return host
  }

  function partsSection(draft: ArchitectureDraft, world: AnnotatedArchitectureModel, onSelect: (id: string) => void, defaultNames?: ReadonlySet<string>): HTMLElement[] {
    const count = draft.parts.filter(part => !isOnlySurface(part)).length
    if (count === 0) return []
    const tree = node('div', '', 'draft-tree')
    paintDraftTree(tree, draftTree(draft, world, defaultNames), toggledParts, onSelect)
    return [section('Parts', count, true, [tree, ...goneRows(draft)])]
  }

  function connectionsSection({ connections }: ArchitectureDraft, world: AnnotatedArchitectureModel, onSelect: (id: string) => void): HTMLElement[] {
    if (connections.length === 0) return []
    const rows = connections.map(connection => connectionRow(connection, world, onSelect))
    return [section('Connections', rows.length, rows.length <= FEW_CONNECTIONS, rows)]
  }

  function flowsSections(draft: ArchitectureDraft, world: AnnotatedArchitectureModel, { activeFlows, onToggleFlow }: DraftReading): HTMLElement[] {
    const storedFlow = ({ title }: DraftFlow) => world.flows.find(flow => flow.draft === undefined && flow.id === plannedFlowId(draft, title))
    const planned = world.flows.filter(flow => flow.draft === draft.id)
    const stored = draft.flows.flatMap(flow => storedFlow(flow) ?? [])
    const visibleFlows = [...planned, ...stored].map(({ id, title }) => ({ flow: { id }, title }))
    const drawn = node('div')
    flowList.paint(drawn, world, activeFlows, onToggleFlow, { title: 'Flows', visibleFlows })
    const undrawn = draft.flows.filter(flow => storedFlow(flow) === undefined).flatMap(flow => undrawnFlowRow(flow, world))
    return undrawn.length === 0 ? [drawn] : [drawn, section('Flows without a connection', undrawn.length, true, undrawn)]
  }

  /** Everything that a draft holds, below what it is for. */
  function contents(draft: ArchitectureDraft, world: AnnotatedArchitectureModel, reading: DraftReading, unsaved = false, defaultNames?: ReadonlySet<string>): HTMLElement[] {
    if (draft.id !== draftId) {
      toggledSections = new Set()
      toggledParts = new Set()
    }
    draftId = draft.id
    return [
      stateLine(draft, world, unsaved),
      ...unsaved ? [] : linkingHint(draft, world),
      ...draft.problem === undefined ? [] : [paragraph('draft-problem', draft.problem)],
      ...partsSection(draft, world, reading.onSelect, defaultNames),
      ...connectionsSection(draft, world, reading.onSelect),
      ...flowsSections(draft, world, reading),
    ]
  }

  return {
    contents,
    /** With `writes`, the pane offers Approve while the draft waits for it. An open approval stays across repaints. */
    paint(host: HTMLElement, draft: ArchitectureDraft, world: AnnotatedArchitectureModel, reading: DraftReading, writes: DraftWrites | undefined): void {
      if (writes !== undefined && isWriteViewOpen(host, draft.id)) return
      host.querySelector('.meta')!.textContent = 'Draft'
      paintPaneTitle(host.querySelector('h1')!, draft.title)
      host.querySelector('.tabs')!.replaceChildren()
      const { projectKey, projectTitle, domainTitle } = draft.project ?? {}
      host.querySelector('.body')!.replaceChildren(
        ...projectKey === undefined || projectTitle === undefined ? [] : [repositoryRow(projectKey, projectTitle, domainTitle)],
        ...draft.outcome === '' ? [] : [markdownBlock(draft.outcome)],
        ...contents(draft, world, reading),
      )
      if (writes !== undefined) paintWriteEntries(host, draft.id, approveEntries(draft, world, writes), writes.onRead)
    },
  }
}

export const draftPaneCss = `
  #details .draft-state { display: flex; align-items: center; gap: 10px; margin: 0 0 14px; }
  .draft-state .state::first-letter, .draft-option .state::first-letter { text-transform: uppercase; }
  #details .draft-linking, #details .draft-problem { margin: 0 0 14px; color: var(--muted); font-size: 11px; line-height: 1.6; white-space: pre-line; overflow-wrap: anywhere; }
  #details .gone { padding: 5px 0; color: var(--muted); text-decoration: line-through; }
  #details .draft-row { display: grid; gap: 2px; width: 100%; padding: 6px 0; border: 0; background: transparent; text-align: left; }
  #details button.draft-row:not(:disabled):hover .name { text-decoration: underline; text-underline-offset: 2px; }
`
