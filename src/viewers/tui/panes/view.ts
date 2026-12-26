import { isEmptyWorld } from '../../../empty-world.ts'
import type { MapColors } from '../atoms/colors.ts'
import { bandTheme, viewerTheme, type ViewerTheme } from '../atoms/theme.ts'
import { choicesById } from '../choices.ts'
import { detailsContentWidth, terminalLayout } from '../layout.ts'
import type { TerminalViewModel } from '../model.ts'
import type { ViewerState } from '../navigation.ts'
import { browsedFlow } from '../navigation-lit.ts'
import { detailsTabs, pickedCommandId, shownFlow, treeRowId } from '../navigation-selection.ts'
import { treeRows } from '../navigation-tree.ts'
import { selectedWorkItem, shownStatuses, workRows } from '../work/model.ts'
import { aboutLine, linksLine, pathLine, zoomNames, type BandFacts } from './bands.ts'
import { diffLines, sourceLines } from './code.ts'
import { DETAILS_TABS, detailsLines, flowLines, keysLines, profileLines, taskLines, taskRecordView } from './details.ts'
import { hierarchyLines, legendLines, revisionLines, workListLines } from './hierarchy.ts'
import { keysLine } from './hints.ts'
import { HIERARCHY_CONTENT_WIDTH, type DetailsView, type ScreenView } from './screen.ts'
import { lineWidth, quietText, type PaneLines } from './text.ts'

/** The keys box or the project profile, which lie over everything else in the pane. */
function overlayView(theme: ViewerTheme, world: TerminalViewModel, state: ViewerState): DetailsView | undefined {
  if (state.overlay === undefined) return undefined
  const width = detailsContentWidth(state)
  const [title, lines] = state.overlay.shows === 'keys'
    ? ['Keys', keysLines(theme, width)]
    : [world.project!.title, profileLines(theme, world.project!, width)]
  return { title, titleColor: theme.foreground, lines: { lines }, scroll: state.detailsScroll }
}

/** An open source, diff or task record. */
function readingView(theme: ViewerTheme, world: TerminalViewModel, state: ViewerState): DetailsView | undefined {
  const width = detailsContentWidth(state)
  if (state.sourceView !== undefined) {
    return { title: `${state.sourceView.file}:${state.sourceView.line}`, titleColor: theme.foreground, lines: { lines: sourceLines(theme, state.sourceView, width) }, scroll: state.detailsScroll }
  }
  if (state.diffView !== undefined) {
    const file = state.diffView.file
    const diff = state.taskRecord?.diff?.files.find(candidate => candidate.file === file)
    return { title: file, titleColor: theme.foreground, lines: { lines: diffLines(theme, { file, diff }, width) }, scroll: state.detailsScroll }
  }
  const record = state.taskRecord === undefined ? undefined : world.work?.items.find(item => item.id === state.taskRecord?.id)
  if (record === undefined) return undefined
  return { title: record.id, titleColor: theme.selected, lines: taskRecordView(theme, record, state.taskRecord?.details, width, state.taskRecord?.row, state.taskRecord?.diff?.files), scroll: 0 }
}

/** The task under the cursor of Work focus. */
function taskView(theme: ViewerTheme, world: TerminalViewModel, state: ViewerState): DetailsView | undefined {
  if (state.work === undefined) return undefined
  const item = selectedWorkItem(world.work, state.work)
  const preview = state.work.preview
  const reason = preview && preview.id === item?.id ? preview.description : undefined
  const lines = item === undefined ? [] : taskLines(theme, item, detailsContentWidth(state), reason)
  return { title: item?.id ?? 'Task', titleColor: item === undefined ? theme.foreground : theme.selected, lines: { lines }, scroll: state.detailsScroll }
}

/** The flow under the cursor of the hierarchy, or the lit one until something is chosen. */
function flowView(theme: ViewerTheme, world: TerminalViewModel, state: ViewerState): DetailsView | undefined {
  const isRead = state.flowReading || state.currentId === undefined
  const flow = browsedFlow(world, state) ?? (isRead ? shownFlow(world, state) : undefined)
  if (flow === undefined) return undefined
  const step = flow.id === state.activeActionId ? state.actionStep : undefined
  return { title: 'Flow', titleColor: theme.selected, lines: flowLines(theme, world, flow, step, detailsContentWidth(state)), scroll: 0 }
}

/** The chosen element or group. */
function choiceView(theme: ViewerTheme, world: TerminalViewModel, state: ViewerState): DetailsView {
  const selected = choicesById(world).get(state.currentId ?? '')
  if (selected === undefined) {
    return { title: 'Details', titleColor: theme.foreground, lines: { lines: [[quietText(theme, 'Nothing chosen')]] }, scroll: 0 }
  }
  const structure = state.codeStructure?.elementId === selected.representationId ? state.codeStructure.files : undefined
  const tabs = detailsTabs(world, selected.representationId)
  const color = selected.kind === 'group' ? theme.foreground : theme[selected.origin]
  return {
    title: selected.title,
    titleColor: state.focus === 'details' ? theme.selected : color,
    tab: tabs.length < 2 ? undefined : DETAILS_TABS.indexOf(state.detailsTab),
    tabCount: tabs.length,
    lines: detailsLines(theme, selected, world, detailsContentWidth(state), state.detailsTab, pickedCommandId(world, state), state.actionCursor, structure, state.workList),
    scroll: state.detailsScroll,
  }
}

/** The first of these that there is. */
function detailsView(theme: ViewerTheme, world: TerminalViewModel, state: ViewerState): DetailsView | undefined {
  if (!terminalLayout(state).details) return undefined
  return overlayView(theme, world, state)
    ?? readingView(theme, world, state)
    ?? taskView(theme, world, state)
    ?? flowView(theme, world, state)
    ?? choiceView(theme, world, state)
}

/** The flows and tree, or the task list in Work focus; absent while the pane is folded. */
function hierarchyView(
  theme: ViewerTheme,
  world: TerminalViewModel,
  state: ViewerState,
): PaneLines | undefined {
  if (!terminalLayout(state).hierarchy) return undefined
  if (state.history !== undefined) {
    return revisionLines(
      theme,
      HIERARCHY_CONTENT_WIDTH,
      state.history,
      { shownId: world.revision?.id, wantedId: state.revisionId },
      state.focus === 'hierarchy',
    )
  }
  if (state.work !== undefined) {
    return workListLines(theme, HIERARCHY_CONTENT_WIDTH, workRows(world, state.work), state.work.selection, shownStatuses(world, state.work), state.focus === 'hierarchy')
  }
  const rowId = treeRowId(world, state.currentId)
  return hierarchyLines(
    theme,
    HIERARCHY_CONTENT_WIDTH,
    world.flows.map(flow => ({ id: flow.id, title: flow.title })),
    treeRows(world, state),
    rowId,
    state.tree.cursor ?? rowId,
    state.activeActionId,
    state.focus === 'hierarchy',
  )
}

/** Everything around the map for one viewer state: the rows above and below it, and the panes beside it. */
export function screenView(facts: BandFacts, colors: MapColors): ScreenView {
  const { world, state } = facts
  const theme = viewerTheme(colors)
  const band = bandTheme(theme, colors)
  const width = state.screen.width - 2
  const zooms = isEmptyWorld(world) ? [] : zoomNames(band, state)
  const isTree = state.work === undefined && state.history === undefined
  return {
    theme, band,
    panes: terminalLayout(state),
    focus: state.focus,
    path: pathLine(band, facts, width - zooms.reduce((sum, name) => sum + lineWidth(name), 0)),
    zooms,
    rows: [aboutLine(band, facts, width), linksLine(band, facts, width), keysLine(band, facts, width)],
    hierarchy: hierarchyView(theme, world, state),
    legend: isTree ? legendLines(theme, HIERARCHY_CONTENT_WIDTH) : undefined,
    details: detailsView(theme, world, state),
  }
}
