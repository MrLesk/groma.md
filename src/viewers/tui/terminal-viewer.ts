import type { CliRenderer, KeyEvent } from '@opentui/core'

import { isEmptyWorld } from '../../empty-world.ts'
import type { GitRevision } from '../../history/revisions.ts'
import type { WorkItemDetails } from '../../types.ts'
import type { TaskDiffPayload } from '../source/diff.ts'
import type { CodeFile } from '../source/structure.ts'
import { mapColors } from './atoms/colors.ts'
import { MAP_KEYS } from './keys.ts'
import { terminalLayout } from './layout.ts'
import { nextCamera, type MapView } from './map/camera.ts'
import { MovingMap } from './map/moving-map.ts'
import { nextZoom } from './map/zoom.ts'
import type { TerminalViewModel } from './model.ts'
import { clickHistoryRevision, refuseRevision, withRevisions } from './navigation-history.ts'
import { litOf } from './navigation-lit.ts'
import { choiceUnder, clickMap, goIn, mapViewOf, panBy, shownMap, zoomTo } from './navigation-map.ts'
import { createMapSearch, reduceSearch } from './navigation-search.ts'
import type { SearchInput } from './navigation-search.ts'
import { clickTreeRow, initialState, reduceViewer, withNewWorld } from './navigation.ts'
import type { ViewerAction, ViewerState } from './navigation.ts'
import { mountScreen } from './panes/screen.ts'
import { screenView } from './panes/view.ts'
import { selectedWorkItem, taskMarks } from './work/model.ts'

interface ViewerOptions {
  openPluginSettings?: () => Promise<void>
  onRefresh?: () => void | Promise<void>
  /** The full record of one task, read when its preview or record opens. */
  readTask?: (id: string) => Promise<WorkItemDetails>
  /** The source outline of a component's Code files, read when its How tab shows. */
  readStructure?: (elementId: string) => Promise<CodeFile[] | undefined>
  /** A component's source file, read when a declaration opens it. */
  readSource?: (elementId: string, file: string) => Promise<{ source: string } | undefined>
  /** One task's file facts and diffs, shared by its record and file reader. */
  readTaskDiff?: (taskId: string) => Promise<TaskDiffPayload | undefined>
  /** The commits that changed the architecture, newest first, read when their list opens. */
  listRevisions?: () => Promise<GitRevision[]>
  /**
   * The architecture of one commit, or of the live working tree. It fails for a commit that Groma cannot read. From then
   * on the structure and the source of files come from what this was asked for last.
   */
  readRevision?: (revisionId?: string) => Promise<TerminalViewModel | undefined>
}

export interface TerminalViewer {
  closed: Promise<void>
  destroy(): void
  refresh(): Promise<void>
  update(next: TerminalViewModel): void
}

/**
 * One terminal session. Every key and every move of the mouse makes the next state, and `repaint` shows it:
 * the panes at once, the map with a short way to its new place.
 */
export function mountTerminalViewer(
  renderer: CliRenderer,
  response: TerminalViewModel,
  options: ViewerOptions = {},
): TerminalViewer {
  let viewModel = response
  let mapSearch = createMapSearch(response)
  let state = initialState(response, renderer)
  let colors = mapColors()
  let closed = false
  let pluginSettingsOpen = false
  /** The map as it was last shown. The camera goes on from there. */
  let shown: MapView | undefined
  /** The commit that `readRevision` was asked for last. Without one it is the live working tree. */
  let askedRevision = response.revision?.id
  const screen = mountScreen(renderer, {
    onResize: () => repaint({ moves: false }),
    onHierarchyRow(id) {
      transition(state.history === undefined
        ? clickTreeRow(viewModel, state, id)
        : clickHistoryRevision(viewModel, state, id))
    },
    onZoomName: zoom => transition(zoomTo(viewModel, state, zoom)),
    onClick: at => transition(clickMap(viewModel, state, at), choiceUnder(viewModel, state, at)),
    onDoubleClick: at => transition(goIn(viewModel, state) ?? state, choiceUnder(viewModel, state, at)),
    onPan(by) {
      state = panBy(state, by)
      repaint({ moves: false })
    },
    onZoom: (step, at) => transition(zoomTo(viewModel, state, nextZoom(state.zoom, step)), choiceUnder(viewModel, state, at)),
  })
  const map = new MovingMap(screen.map)

  /** Shows the state. The hand and the size of the terminal move the map at once, anything else moves it a short way. */
  function repaint({ moves = true, pointed }: { moves?: boolean; pointed?: string } = {}): void {
    if (closed || screen.map.isDestroyed) return
    state = { ...state, screen: { width: renderer.width, height: renderer.height } }
    const lit = litOf(viewModel, state)
    const view = mapViewOf(viewModel, state, lit)
    const empty = isEmptyWorld(viewModel)
    const visible = !empty && terminalLayout(state).map
    // Draw the movement hint and the map from the same camera position.
    if (visible) state = { ...state, camera: nextCamera(shown, view, pointed) }
    screen.apply(screenView({ world: viewModel, state, lit, layout: view.layout }, colors))
    if (empty) map.showEmpty(viewModel.project?.title ?? '', colors)
    if (!visible) return
    const { camera } = state
    shown = { ...view, camera }
    // While a flow is lit, its ends carry the marks.
    const tasks = lit?.isFlow ? [] : taskMarks(viewModel, view.layout, state.work, state.workList)
    map.show({ map: shownMap(viewModel, state), camera, lit, tasks, colors }, moves)
  }

  /** The map stands on the terminal's own background, also when that changes while the viewer is open. */
  function takeBackground({ defaultBackground }: { defaultBackground: string | null }): void {
    const next = mapColors(defaultBackground ?? undefined)
    if (next.paper === colors.paper) return
    colors = next
    repaint({ moves: false })
  }

  function release(): void {
    map.stop()
    renderer.keyInput.off('keypress', onKeypress)
    renderer.off('palette', takeBackground)
    renderer.off('destroy', onRendererDestroy)
  }

  function onRendererDestroy(): void {
    if (closed) return
    closed = true
    release()
  }

  function destroy(): void {
    if (closed) return
    closed = true
    release()
    renderer.destroy()
  }

  function refresh(): Promise<void> {
    if (closed) return Promise.resolve()
    return Promise.resolve(options.onRefresh?.())
  }

  function update(next: TerminalViewModel): void {
    if (closed) return
    mapSearch = createMapSearch(next)
    const kept = withNewWorld(viewModel, next, state, mapSearch)
    viewModel = next
    transition(kept)
  }

  /** The state changes, what it lacks is read, and the screen follows. `pointed` is what is under the mouse. */
  function transition(next: ViewerState, pointed?: string): void {
    state = next
    loadPending()
    repaint({ pointed })
  }

  /** The list is read each time it opens, so it has the newest commits. */
  function loadPendingHistory(): void {
    if (state.history === undefined || state.history.revisions !== undefined) return
    state = { ...state, history: { ...state.history, revisions: null } }
    void options.listRevisions?.().then(revisions => {
      if (!closed && state.history?.revisions === null) take(withRevisions(state, revisions))
    })
  }

  /** Asks for every commit the reader wants, also for the shown one again: the host then drops the other one it still reads. */
  function loadPendingRevision(): void {
    const { revisionId } = state
    if (options.readRevision === undefined || revisionId === askedRevision) return
    askedRevision = revisionId
    const isWanted = () => !closed && askedRevision === revisionId
    void options.readRevision(revisionId).then(
      next => { if (isWanted() && next !== undefined) update(next) },
      () => {
        if (!isWanted()) return
        take(refuseRevision(viewModel, state))
        askedRevision = state.revisionId
      },
    )
  }

  /** Browsing and opening the same task share one read, even when Enter comes before the description. */
  let preview: { id: string; updatedAt: string; read: Promise<WorkItemDetails | undefined> } | undefined
  function loadTaskPreview(): void {
    const { work } = state
    if (!work) preview = undefined
    if (!work || state.taskRecord || !options.readTask || !terminalLayout(state).details) return
    const item = selectedWorkItem(viewModel.work, work)
    if (!item || (preview?.id === item.id && preview.updatedAt === item.updatedAt)) return
    // Keep the summary when the task source cannot supply its description.
    const read = options.readTask(item.id).catch(() => undefined)
    preview = { id: item.id, updatedAt: item.updatedAt, read }
    void read.then(details => {
      if (!closed && state.work && preview?.read === read) take({ work: { ...state.work, preview: details } })
    })
  }

  /** Whatever the reader opened and the viewer still lacks: the revision list, a revision, record, structure, source file, or diff. */
  function loadPending(): void {
    loadPendingHistory()
    loadPendingRevision()
    loadTaskPreview()
    const { taskRecord, sourceView, currentId } = state
    if (taskRecord !== undefined && taskRecord.diff === undefined) {
      const details = taskRecord.details ?? (preview?.id === taskRecord.id ? preview.read : options.readTask?.(taskRecord.id))
      state = { ...state, taskRecord: { ...taskRecord, diff: null } }
      void Promise.all([
        details,
        options.readTaskDiff?.(taskRecord.id),
      ]).then(([details, diff]) => {
        if (!closed && state.taskRecord?.id === taskRecord.id) take({ taskRecord: { ...state.taskRecord, details, diff: diff ?? null } })
      })
    }
    const component = viewModel.elements.find(element => element.representationId === currentId && element.kind === 'component')
    if (state.detailsTab === 'how' && component !== undefined && state.codeStructure?.elementId !== component.representationId) {
      state = { ...state, codeStructure: { elementId: component.representationId, files: [] } }
      void options.readStructure?.(component.representationId).then(files => {
        if (!closed && state.currentId === component.representationId) take({ codeStructure: { elementId: component.representationId, files: files ?? [] } })
      })
    }
    if (sourceView !== undefined && sourceView.text === undefined && currentId !== undefined) {
      void options.readSource?.(currentId, sourceView.file).then(payload => {
        if (!closed && state.sourceView?.file === sourceView.file) take({ sourceView: { ...sourceView, text: payload?.source ?? '' } })
      })
    }
  }

  /** A read arrived: the state takes it and the screen repaints. */
  function take(part: Partial<ViewerState>): void {
    state = { ...state, ...part }
    repaint()
  }

  function actionFor(key: KeyEvent): ViewerAction | undefined {
    if (key.ctrl) return undefined
    return MAP_KEYS.find(({ name, shift = key.shift }) => name === key.name && shift === key.shift)?.action
  }

  function searchInputFor(key: KeyEvent): SearchInput | undefined {
    if (key.name === 'escape') return { type: 'cancel' }
    if (key.name === 'return') return { type: 'accept' }
    if (key.name === 'backspace') return { type: 'delete' }
    if (key.name === 'down') return { type: 'next' }
    if (key.name === 'up') return { type: 'previous' }
    if (key.name === 'space') return { type: 'char', char: ' ' }
    if (key.name?.length === 1 && !key.ctrl) return { type: 'char', char: key.name }
    return undefined
  }

  /** The keys that do more than change the state. */
  function handleSessionKey(key: KeyEvent): boolean {
    if (key.ctrl) return false
    if (key.name === 'q' || (key.name === 'escape' && isEmptyWorld(viewModel))) destroy()
    else if (key.name === 'r') void refresh()
    else return isEmptyWorld(viewModel)
    return true
  }

  function openPluginSettings(key: KeyEvent): boolean {
    if (key.name === 's' && key.shift && !key.ctrl && state.search === undefined && options.openPluginSettings) {
      pluginSettingsOpen = true
      void options.openPluginSettings().finally(() => { pluginSettingsOpen = false; repaint() })
      return true
    }
    return false
  }

  function globalKey(key: KeyEvent): boolean {
    if (key.eventType === 'release' || pluginSettingsOpen) return true
    if (openPluginSettings(key)) return true
    // Groma owns pane navigation; focused toolkit scrollbars must not scroll again.
    key.preventDefault()
    if (key.ctrl && key.name === 'c') { destroy(); return true }
    return false
  }

  function onKeypress(key: KeyEvent): void {
    if (globalKey(key)) return
    if (state.search !== undefined) {
      const input = searchInputFor(key)
      if (input !== undefined) transition(reduceSearch(viewModel, mapSearch, state, input))
      return
    }
    if (handleSessionKey(key)) return
    if (key.name === '/' && state.work === undefined) {
      transition(reduceSearch(viewModel, mapSearch, state, { type: 'open' }))
      return
    }
    const action = actionFor(key)
    if (action !== undefined) transition(reduceViewer(viewModel, state, action))
  }

  renderer.keyInput.on('keypress', onKeypress)
  renderer.on('palette', takeBackground)
  renderer.once('destroy', onRendererDestroy)
  // A renderer without a terminal has no background to report.
  renderer.getPalette().then(takeBackground, () => {})
  repaint()

  return { closed: renderer.closed, destroy, refresh, update }
}
