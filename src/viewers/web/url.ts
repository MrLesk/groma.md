import type { ComponentChange } from '../../history/comparison.ts'
import { tagFocusInUse, type TagFocus } from '../../tag-selection.ts'
import { comparisonDefaultTab } from './comparison/details.ts'
import type { Comparison } from '../../history/comparison.ts'
import type { GitRevision } from '../../history/revisions.ts'
import type { AnnotatedArchitectureModel, AnnotatedElement, AnnotatedRelationship, ArchitectureGraph, C4Kind, WorkItem } from '../../types.ts'
import type { FlowRef } from '../flows.ts'
import { bundledThemes } from '../../themes/bundled.ts'
import { AUTO_THEME, isThemeMode, type ThemeDefinition } from '../../themes/definition.ts'
import { mapControlEntries, readMapControls, type MapControls } from './chrome/map-view.ts'
import type { DetailsTab } from './organisms/details.ts'
import { flowSelection } from './flow/state.ts'
import { draftWithId, noSelection, selectArchitecture, selectedArchitecture, selectTask } from './selection.ts'
import type { Selection } from './selection.ts'

/** What the page's query string carries, so a view opens again from its link. */
export interface ViewState extends MapControls {
  revision?: string
  from?: string
  file?: string
  line?: number
  selection: Selection
  flows: FlowRef[]
  /** The focused tags, their match mode and the excluded tags. */
  tagFocus: TagFocus
  tab: DetailsTab
  /** Auto, or the id of an enabled theme. */
  theme: string
  hudVisible: boolean
  inset?: number
  embed?: string
  /** The `search` entry of the embedding address, kept as the map rewrites it; see backlogOwnsSearch. */
  searchHost?: string
}

/**
 * Backlog's architecture page opens the map with `embed=backlog&search=backlog` when Backlog opens its own search for
 * the map's `{ gromaOpenSearch: true }` message. Only then do Cmd+K and Ctrl+K belong to Backlog's search. A Backlog that
 * sends `embed=backlog` alone predates that message, so its map keeps its own Cmd/Ctrl+K search, hint and Help.
 * The page builder and the browser both read this, so the Help text and the keys always agree.
 */
export function backlogOwnsSearch(url: Pick<URL, 'search'>): boolean {
  const params = new URLSearchParams(url.search)
  return params.get('embed') === 'backlog' && params.get('search') === 'backlog'
}

/**
 * The entries the embedding page put in the map's address, which every address the map writes keeps. theme is not
 * listed: the map writes it as its own view state.
 */
export function embeddingEntries(view: ViewState): Pick<ViewState, 'inset' | 'embed' | 'searchHost'> {
  return {
    ...(view.inset === undefined ? {} : { inset: view.inset }),
    ...(view.embed === undefined ? {} : { embed: view.embed }),
    ...(view.searchHost === undefined ? {} : { searchHost: view.searchHost }),
  }
}

/**
 * `revisions` in a link asks the page to open its revision picker's commit list. It is a request and not view state:
 * the page acts on it once and the addresses it writes afterwards leave it out.
 */
export const REVISIONS_REQUEST = 'revisions'

export function asksForRevisions(url: Pick<URL, 'search'>): boolean {
  return new URLSearchParams(url.search).has(REVISIONS_REQUEST)
}

/** A selected element is named by its kind: `actor=<id>`, `system=<id>`, `container=<id>` or `component=<id>`. */
const KINDS: C4Kind[] = ['actor', 'system', 'container', 'component']

function relationshipFor(
  value: string,
  byId: ReadonlyMap<string, AnnotatedElement>,
  world: ArchitectureGraph,
): AnnotatedRelationship | undefined {
  const [from, to] = value.split('/')
  const source = byId.get(from ?? '')?.representationId
  const target = byId.get(to ?? '')?.representationId
  return world.relationships.find(item => item.source === source && item.target === target)
}

function architectureId(
  name: string,
  value: string,
  byId: ReadonlyMap<string, AnnotatedElement>,
  world: ArchitectureGraph,
): string | undefined {
  if (name === 'group') return world.groups.find(group => group.id === value)?.id
  const element = byId.get(value)
  if (KINDS.includes(name as C4Kind) && element?.kind === name) return element.representationId
  return name === 'relationship' ? relationshipFor(value, byId, world)?.id : undefined
}

function architectureSelection(
  params: URLSearchParams,
  world: ArchitectureGraph,
): Selection {
  const byId = new Map(world.elements.map(element => [element.id, element]))
  let selection: Selection = noSelection
  for (const [name, value] of params) {
    const id = architectureId(name, value, byId, world)
    // Each parameter is one additive pick. A repeated id is skipped, because an additive pick of a selected id takes it out.
    if (id === undefined || selectedArchitecture(selection).includes(id)) continue
    selection = selectArchitecture(selection, id, true, world.groups)
  }
  return selection
}

function activeFlows(params: URLSearchParams, world: ArchitectureGraph): FlowRef[] {
  const flows: FlowRef[] = [...new Set(params.getAll('flow'))]
    .filter(id => world.flows.some(item => item.id === id)).map(id => ({ id }))
  const active = flows.at(-1)
  const flow = world.flows.find(item => item.id === active?.id)
  if (flow === undefined || active === undefined) return flows
  const requested = Number(params.get('step'))
  const step = Number.isInteger(requested) && requested >= 1 && requested <= flow.steps.length ? requested - 1 : undefined
  if (step !== undefined) active.step = step
  return flows
}

function readTagFocus(params: URLSearchParams, world: ArchitectureGraph): TagFocus {
  return tagFocusInUse(world, {
    focused: params.getAll('tag'),
    match: params.get('match') === 'all' ? 'all' : 'any',
    excluded: params.getAll('not'),
  })
}

function appendTagFocus(pairs: [string, string][], focus: TagFocus): void {
  for (const tag of focus.focused) pairs.push(['tag', encodeURIComponent(tag)])
  if (focus.match === 'all') pairs.push(['match', 'all'])
  for (const tag of focus.excluded) pairs.push(['not', encodeURIComponent(tag)])
}

function sourceState(
  params: URLSearchParams,
  selected: AnnotatedElement | undefined,
  comparison?: Comparison,
): Pick<ViewState, 'file' | 'line'> {
  if (selected?.kind !== 'component') return {}
  const requestedFile = params.get('file')
  const file = (comparison?.components[selected.id]?.files ?? selected.code).find(reference => reference.file === requestedFile)?.file
  if (file === undefined) return {}
  const requestedLine = Number(params.get('line'))
  return Number.isInteger(requestedLine) && requestedLine > 0
    ? { file, line: requestedLine }
    : { file }
}

function appendSourceState(
  pairs: [string, string][],
  state: ViewState,
  selected: AnnotatedElement | undefined,
  comparison?: Comparison,
): void {
  if (state.file === undefined || selected?.kind !== 'component') return
  const file = (comparison?.components[selected.id]?.files ?? selected.code).find(reference => reference.file === state.file)?.file
  if (file === undefined) return
  pairs.push(['file', file])
  if (state.line !== undefined) pairs.push(['line', String(state.line)])
}

/** A publication can select a theme through its architecture/{theme}/ directory, when the project enables that theme. */
function pathTheme(pathname: string, themes: readonly ThemeDefinition[]): string | undefined {
  const published = pathname.match(/\/architecture\/([^/]+)\/?$/)?.[1]
  return isThemeMode(published, themes) ? published : undefined
}

/**
 * The theme a link asks for: its `theme` entry, else its publication path, else the given default. An entry or a path
 * that names no enabled theme is passed over, so an old link falls back instead of breaking.
 */
export function readTheme(
  url: Pick<URL, 'search' | 'pathname'>,
  defaultTheme: string = AUTO_THEME,
  themes: readonly ThemeDefinition[] = bundledThemes,
): string {
  const selected = new URLSearchParams(url.search).get('theme')
  return isThemeMode(selected, themes) ? selected : pathTheme(url.pathname, themes) ?? defaultTheme
}

function readTab(params: URLSearchParams, file: string | undefined, change: ComponentChange | undefined): DetailsTab {
  if (file !== undefined || params.get('tab') === 'how') return 'how'
  if (params.get('tab') === 'tasks') return 'tasks'
  return params.has('tab') ? 'what' : comparisonDefaultTab(change)
}

function appendTab(pairs: [string, string][], state: ViewState, change: ComponentChange | undefined): void {
  if (state.selection.kind !== 'architecture') return
  if (state.tab !== 'what' || comparisonDefaultTab(change) === 'how') pairs.push(['tab', state.tab])
}

/**
 * Reads the ordered architecture selection (repeated `<kind>=<id>` and
 * `relationship=<source id>/<target id>` entries, or a single `group=<id>`), `task=<id>` or `draft=<id>`,
 * checked flows (repeated `flow=<id>`) and the last flow's one-based `step=<number>`,
 * tag focus (repeated `tag=<tag>` and `not=<tag>`, `match=all`), `tab=how|tasks`, `view=iso|2d|layers`, `hide=<comma-separated filters>`,
 * `theme=auto|<theme id>` and `hud=off`. A query theme overrides
 * the publication path theme, then the saved default. Ids are the authored ids; anything the world
 * or the work does not know is ignored, a kind naming an element of another kind included.
 */
export function readView(
  url: Pick<URL, 'search' | 'pathname'>,
  world: AnnotatedArchitectureModel,
  work: readonly WorkItem[],
  revisions: readonly GitRevision[] = [],
  defaultTheme: string = AUTO_THEME,
  comparison?: Comparison,
  defaultControls?: MapControls,
  themes: readonly ThemeDefinition[] = bundledThemes,
): ViewState {
  const params = new URLSearchParams(url.search)
  const inset = Number(params.get('inset'))
  const embed = params.get('embed') ?? undefined
  const searchHost = params.get('search') ?? undefined
  const revision = revisions.find(candidate => candidate.id === params.get('revision'))?.id
  const flows = activeFlows(params, world)
  const selection = readSelection(params, world, work, flows)
  const selected = selection.kind === 'architecture'
    ? world.elements.find(element => element.representationId === selection.ids.at(-1))
    : undefined
  const source = sourceState(params, selected, comparison)
  return {
    ...readMapControls(params, defaultControls),
    ...(revision === undefined ? {} : { revision }),
    ...(Number.isInteger(inset) && inset > 0 ? { inset } : {}),
    ...(embed === undefined || embed === '' ? {} : { embed }),
    ...(searchHost === undefined || searchHost === '' ? {} : { searchHost }),
    ...source,
    selection,
    flows,
    tagFocus: readTagFocus(params, world),
    tab: readTab(params, source.file, comparison?.components[selected?.id ?? '']),
    theme: readTheme(url, defaultTheme, themes),
    hudVisible: params.get('hud') !== 'off',
  }
}

/** The architecture named by the link owns the pane first, then a task, then a draft, then the last checked flow. */
function readSelection(
  params: URLSearchParams, world: AnnotatedArchitectureModel, work: readonly WorkItem[], flows: readonly FlowRef[],
): Selection {
  const architecture = architectureSelection(params, world)
  if (architecture.kind !== 'none') return architecture
  const task = work.find(candidate => candidate.id === params.get('task'))
  if (task !== undefined) return selectTask(task.id)
  const draft = draftWithId(params.get('draft') ?? undefined, world)
  return draft === undefined ? flowSelection(flows) : { kind: 'draft', id: draft.id }
}

function relationshipEnds(
  relationshipId: string | undefined,
  elements: ReadonlyMap<string, AnnotatedElement>,
  world: ArchitectureGraph,
): string | undefined {
  const relationship = world.relationships.find(item => item.id === relationshipId)
  const source = elements.get(relationship?.source ?? '')
  const target = elements.get(relationship?.target ?? '')
  return source === undefined || target === undefined ? undefined : `${source.id}/${target.id}`
}

function appendSelection(
  pairs: [string, string][],
  state: ViewState,
  elements: ReadonlyMap<string, AnnotatedElement>,
  world: ArchitectureGraph,
  work: readonly WorkItem[],
): void {
  if (state.selection.kind === 'architecture') {
    for (const id of state.selection.ids) {
      const element = elements.get(id)
      const relationship = relationshipEnds(id, elements, world)
      if (element !== undefined) pairs.push([element.kind, element.id])
      else if (world.groups.some(group => group.id === id)) pairs.push(['group', id])
      else if (relationship !== undefined) pairs.push(['relationship', relationship])
    }
    return
  }
  if (state.selection.kind === 'draft') pairs.push(['draft', state.selection.id])
  if (state.selection.kind !== 'task') return
  const taskId = state.selection.id
  const task = work.find(item => item.id === taskId)
  if (task !== undefined) pairs.push(['task', task.id])
}

function appendFlow(pairs: [string, string][], flow: FlowRef | undefined, world: ArchitectureGraph): void {
  const record = world.flows.find(item => item.id === flow?.id)
  if (record === undefined) return
  pairs.push(['flow', record.id])
  if (flow?.step !== undefined && record.steps[flow.step] !== undefined) pairs.push(['step', String(flow.step + 1)])
}

/** The query string includes map-control defaults so recipients open the same presentation. */
export function writeView(
  state: ViewState,
  world: ArchitectureGraph,
  work: readonly WorkItem[],
  pathname: string,
  comparison?: Comparison,
  themes: readonly ThemeDefinition[] = bundledThemes,
): string {
  const elements = new Map(world.elements.map(element => [element.representationId, element]))
  const selected = state.selection.kind === 'architecture'
    ? elements.get(state.selection.ids.at(-1) ?? '')
    : undefined
  const pairs: [string, string][] = []
  if (state.revision !== undefined) pairs.push(['revision', state.revision])
  if (state.from !== undefined) pairs.push(['from', state.from])
  appendSelection(pairs, state, elements, world, work)
  appendTab(pairs, state, comparison?.components[selected?.id ?? ''])
  appendSourceState(pairs, state, selected, comparison)
  for (const flow of state.flows) {
    appendFlow(pairs, flow === state.flows.at(-1) ? flow : { id: flow.id }, world)
  }
  appendTagFocus(pairs, state.tagFocus)
  pairs.push(...mapControlEntries(state))
  if (state.theme !== (pathTheme(pathname, themes) ?? AUTO_THEME)) pairs.push(['theme', state.theme])
  if (!state.hudVisible) pairs.push(['hud', 'off'])
  if (state.inset !== undefined) pairs.push(['inset', String(state.inset)])
  if (state.embed !== undefined) pairs.push(['embed', encodeURIComponent(state.embed)])
  if (state.searchHost !== undefined) pairs.push(['search', encodeURIComponent(state.searchHost)])
  return pairs.length === 0 ? '' : `?${pairs.map(([key, value]) => `${key}=${value}`).join('&')}`
}
