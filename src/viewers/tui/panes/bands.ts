import { awaitsCuration, firstScanHint, firstScanTitle, hasComponents, isEmptyWorld, noComponentsHint, noComponentsTitle } from '../../../empty-world.ts'
import { ancestorIds } from '../../relationship-text.ts'
import { countOf, fitted, textWidth } from '../atoms/text.ts'
import type { ViewerTheme } from '../atoms/theme.ts'
import { choicesById, parentsOnMap } from '../choices.ts'
import type { Lit } from '../map/lit.ts'
import type { MapLayout } from '../map/layout/layout.ts'
import { ZOOMS, ZOOM_NAMES } from '../map/zoom.ts'
import type { TerminalViewModel } from '../model.ts'
import type { ViewerState } from '../navigation.ts'
import { elementsById, shownFlow } from '../navigation-selection.ts'
import { selectedWorkItem, workGroups } from '../work/model.ts'
import { accent, bold, chunk, inverse, lineWidth, plain, quietText, type Line } from './text.ts'

/** The rows above and below the map: where the reader is, what is lit, and what it has to do with the rest. */

/** Everything a row can tell about. */
export interface BandFacts {
  world: TerminalViewModel
  state: ViewerState
  lit: Lit | undefined
  layout: MapLayout
}

/** Below this width the top row numbers the zooms and leaves out their names. */
const NAMED_ZOOMS_WIDTH = 70

/** One line for each of ZOOMS, for the right end of the top row. The current zoom stands out. */
export function zoomNames(theme: ViewerTheme, { zoom: current, screen }: Pick<ViewerState, 'zoom' | 'screen'>): Line[] {
  return ZOOMS.map((zoom, index) => {
    const name = screen.width < NAMED_ZOOMS_WIDTH ? '' : `${ZOOM_NAMES[zoom]} `
    return [(zoom === current ? inverse : quietText)(theme, ` ${index + 1} ${name}`)]
  })
}

const STEP = ' › '

/** The system, the container and the group around what is chosen, then its name. A row that is too short leaves out the start. */
export function pathLine(theme: ViewerTheme, { world, lit }: Pick<BandFacts, 'world' | 'lit'>, width: number): Line {
  const names = pathOf(world, lit?.chosen)
  while (names.length > 1 && textWidth(names.join(STEP)) > width) names.shift()
  const name = names.pop()!
  return [...names.map(around => quietText(theme, `${around}${STEP}`)), bold(theme, fitted(name, width))]
}

function pathOf(world: TerminalViewModel, chosen: string | undefined): string[] {
  if (world.revision !== undefined) return [`${world.revision.shortId} · ${world.revision.subject}`]
  if (chosen === undefined) return [mapTitle(world)]
  const choices = choicesById(world)
  return ancestorIds(chosen, parentsOnMap(world)).map(id => choices.get(id)!.title).reverse()
}

/** The one system of the project, or the project when it has several. */
function mapTitle({ elements, project }: TerminalViewModel): string {
  const systems = elements.filter(element => element.kind === 'system' && !element.external)
  return (systems.length === 1 ? systems[0]!.title : project?.title) ?? ''
}

/** The flow, the task or the choice that is lit; else how much the map shows. */
export function aboutLine(theme: ViewerTheme, { world, state, lit }: BandFacts, width: number): Line {
  if (isEmptyWorld(world)) return []
  const [title, ...facts] = aboutLit(world, state, lit) ?? ['', sizeOf(world)]
  const name = title === '' ? '' : `${fitted(title!, width)}  `
  const about = facts.filter(fact => fact !== undefined && fact !== '').join('  ')
  return [bold(theme, name), quietText(theme, fitted(about, Math.max(0, width - textWidth(name))))]
}

function aboutLit(world: TerminalViewModel, state: ViewerState, lit: Lit | undefined): (string | undefined)[] | undefined {
  const task = selectedWorkItem(world.work, state.work)
  if (task !== undefined) return [task.id, task.title]
  const flow = lit?.isFlow ? shownFlow(world, state) : undefined
  if (flow !== undefined) return [flow.title, flow.description]
  const choice = lit?.chosen === undefined ? undefined : choicesById(world).get(lit.chosen)
  if (choice === undefined) return undefined
  return [choice.title, choice.kind === 'group' ? undefined : choice.technology, choice.description]
}

function sizeOf(world: TerminalViewModel): string {
  const parts = world.elements.filter(element => element.kind === 'component')
  const planned = parts.filter(part => part.origin === 'draft').length
  const components = countOf(parts.length, 'component')
  if (planned) {
    const virtual = parts.filter(part => part.origin === 'virtual').length
    const observed = parts.length - planned - virtual
    return `${components} · ${observed} observed · ${planned} draft${virtual ? ` · ${virtual} virtual` : ''}`
  }
  const containers = world.sheet.slabs.length
  return containers === 0 ? components : `${components} in ${countOf(containers, 'container')}`
}

/** What the chosen element or group uses and what uses it, the step of a flow, or what a task touches; else what waits outside the map. */
export function linksLine(theme: ViewerTheme, facts: BandFacts, width: number): Line {
  const { lit } = facts
  if (lit === undefined) return noticeLine(theme, facts.world, width)
  if (lit.isFlow) return stepLine(theme, facts, width)
  const lists = ([['uses', lit.uses], ['used by', lit.usedBy], ['touches', lit.involved]] as const)
    .map(([label, ids]) => ({ label, names: drawnNames(facts, ids) })).filter(({ names }) => names.length > 0)
  const room = Math.floor(width / Math.max(1, lists.length))
  return lists.flatMap(({ label, names }, index) => {
    const line = namesLine(theme, label, names, room - 2)
    const isLast = index === lists.length - 1
    return isLast ? line : [...line, plain(theme, ' '.repeat(room - lineWidth(line)))]
  })
}

/** The names the map draws for these elements, each once. */
function drawnNames({ world, layout }: BandFacts, ids: ReadonlySet<string>): string[] {
  const choices = choicesById(world)
  return [...new Set([...ids].flatMap(id => choices.get(layout.places.get(id)?.key ?? '')?.title ?? []))]
}

/** As many names as fit, and how many are left out. */
function namesLine(theme: ViewerTheme, label: string, names: readonly string[], width: number): Line {
  const line = [quietText(theme, `${label} `)]
  for (const [index, name] of names.entries()) {
    const more = `+${names.length - index}`
    const isLast = index === names.length - 1
    if (lineWidth(line) + textWidth(name) + (isLast ? 0 : 2 + more.length) > width) return [...line, quietText(theme, more)]
    line.push(accent(theme, isLast ? name : `${name}  `))
  }
  return line
}

function stepLine(theme: ViewerTheme, { world, state }: BandFacts, width: number): Line {
  const { steps } = shownFlow(world, state)!
  if (state.actionStep === undefined) return [quietText(theme, countOf(steps.length, 'step'))]
  const { source, target, action } = steps[state.actionStep]!
  const elements = elementsById(world)
  const place = `${state.actionStep + 1}/${steps.length}  `
  const ends = `${elements.get(source)!.title} → ${elements.get(target)!.title}`
  const left = width - textWidth(place) - textWidth(ends) - 2
  return [quietText(theme, place), accent(theme, ends), quietText(theme, left > 0 ? `  ${fitted(action, left)}` : '')]
}

/**
 * With nothing lit, what the reader could do next: about a scanner that needs attention, then a first scan, then what else
 * there is to say about the scanners, then the tasks. The key at the start of a row opens what the row tells about.
 */
function noticeLine(theme: ViewerTheme, world: TerminalViewModel, width: number): Line {
  const isLive = world.revision === undefined
  const notice = world.pluginSettings?.notice
  const needsAttention = notice?.tone === 'warning' || notice?.tone === 'error'
  if (isLive && !needsAttention && awaitsCuration(world)) {
    return [accent(theme, firstScanTitle), plain(theme, fitted(` · ${firstScanHint}`, width - textWidth(firstScanTitle)))]
  }
  if (notice?.message) return [bold(theme, 'S'), chunk(fitted(` Scanners · ${notice.message}`, width - 1), noticeColor(theme, notice.tone))]
  if (isEmptyWorld(world)) return []
  if (isLive && !hasComponents(world)) return [plain(theme, fitted(`${noComponentsTitle} · ${noComponentsHint}`, width))]
  return tasksLine(theme, world, width)
}

/** How many Backlog tasks have each status, or how many there are when the row is too short for that. */
function tasksLine(theme: ViewerTheme, { work }: TerminalViewModel, width: number): Line {
  const groups = workGroups(work)
  if (groups.length === 0) return []
  const counts = ` Backlog · ${groups.map(group => `${group.items.length} ${group.status}`).join(' · ')}`
  return [bold(theme, 'w'), quietText(theme, textWidth(counts) < width ? counts : ` Backlog · ${countOf(work!.items.length, 'task')}`)]
}

function noticeColor(theme: ViewerTheme, tone: string): ViewerTheme['foreground'] {
  return tone === 'hint' ? theme.syntax.type : theme.modified
}
