import { comparisonDefaultTab } from './comparison/details.ts'
import { createComparisonControl } from './comparison/control.ts'
import { createProjectSettings } from './settings/control.ts'
import { createProjectReview } from './review/control.ts'
import type { AnnotatedElement, ArchitectureDraft, WorkItem } from '../../types.ts'
import { elementWorkGroups, touchedElements, type WorkPin } from '../../work/pins.ts'
import type { FlowRef } from '../flows.ts'
import { createAddControl } from './chrome/add.ts'
import { createEmptyState } from './chrome/empty.ts'
import { createMapDebugPanel } from './chrome/map-debug.ts'
import { bindMapView, readSavedMapControls, saveMapControls } from './chrome/map-view.ts'
import { bindC4Filter } from './chrome/c4-filter.ts'
import { bindTagFocus } from './tags/tag-focus.ts'
import { measureFrame, pinArea, taskPinTarget, type MapFrame } from './chrome/frame.ts'
import { bindChromeActions, cameraActions, createWebShell, pageHosts } from './chrome/shell.ts'
import { bindThemeControl, readSavedTheme } from './chrome/theme-control.ts'
import { paintHeaderSummary } from './chrome/stats.ts'
import { createWebDataSource, openWebBoot } from './data.ts'
import { backlogSearchRequest, bindEmbeddedHost, readBacklogReload } from './embedding.ts'
import { draftFocus } from './draft/focus.ts'
import { bindDraftList } from './draft/list.ts'
import { createDrawing, type Drawing } from './drawing/control.ts'
import { createFlowList } from './flow/list.ts'
import { flowFocus, flowHighlight, flowSelection, retainFlows, toggleFlowActivation, type WebFlowRef } from './flow/state.ts'
import { paintFlowReturn } from './flow/reader.ts'
import { centreOf, fitArchitecture, fitHighlights, pan, zoomLimits } from './iso/camera/camera.ts'
import { createMap, type MapFocus } from './iso/painting/map.ts'
import { createMapHighlights } from './iso/highlights.ts'
import { bindMapPointer } from './iso/camera/pointer.ts'
import { createCameraFocus } from './iso/camera/focus.ts'
import { createCameraSession } from './iso/camera/session.ts'
import { presentScene, createMapAnimator, createMapMotion } from './iso/view-motion/presentation.ts'
import { createRecordPanes } from './organisms/record-panes.ts'
import { detailsTabAfterSelection, detailsTabAfterWork, type DetailsTab, inspectSelection, paintDetails } from './organisms/details.ts'
import { createHierarchy } from './organisms/hierarchy.ts'
import { hasUnsavedWriteChanges, mayLeaveWriteView } from './organisms/write-view.ts'
import { bindMarkdownDetailsSession } from './markdown/details-history.ts'
import { createPins } from './work/pins.ts'
import { createTip } from './organisms/tip.ts'
import { bindProjectPencil } from './project/editor.ts'
import { createAuthoring } from './authoring.ts'
import { createAppearancePreview } from './editing/appearance-preview.ts'
import { createRevisionControl } from './revision/control.ts'
import { createSearchSession } from './search/session.ts'
import { createWorkIsland } from './work/island.ts'
import { openWorkSelection, toggleWorkSelection } from './work/selection.ts'
import type { WebBootPayload, WebPayload, WebWorkPayload } from './payload.ts'
import { draftWithId, initialSystem, isKnownArchitecture, noSelection, primarySelection, retainAcrossRevisions, retainLiveSelection, selectArchitecture, selectMapArchitecture, selectOne, selectedArchitecture, selectedDraft, selectTask } from './selection.ts'
import { createSourceControl } from './source/control.ts'
import { createTaskDiffControl } from './task-diff/control.ts'
import { embeddingEntries, readView, writeView } from './url.ts'
const reload = readBacklogReload(window)
const initialUrl = reload?.url ?? location
const boot = openWebBoot(JSON.parse(document.getElementById('world')!.textContent!) as WebBootPayload, initialUrl)
const data = createWebDataSource(boot)
let { world, work, sheet, pins: currentPins } = boot
let project = boot.project ?? undefined
let mapMeta = { generation: boot.generation, timings: boot.timings }
const opened = readView(initialUrl, world, work.items, boot.revisions, readSavedTheme(localStorage, boot.themes), boot.comparison, readSavedMapControls(localStorage), boot.themes)
saveMapControls(opened, localStorage)
const changes = createComparisonControl(document.body, select, () => { repaintScene(false); paintViewState() })
changes.update(world, boot.comparison, boot.revision?.id, undefined)
const mapMotion = createMapMotion(sheet)
mapMotion.choose(opened.mapView, 0, false)
const filterC4 = bindC4Filter(document.getElementById('c4-filter')!, opened.hiddenFilters, () => { repaintScene(false); rememberMapControls() })
const debug = createMapDebugPanel(document.body, () => ({ ...mapMeta, world, sheet }))
/** A person's gesture changes it only after mayLeaveWriteView(detailsHost) agrees. */
let selection = opened.selection
const appearance = createAppearancePreview(document.getElementById('details')!, () => selectedArchitecture(selection), () => repaintScene(false))
/** Set once, below, after everything it needs. Undefined where the map cannot be drawn on. */
let drawing: Drawing | undefined
function projectedScene() {
  const presented = presentScene(appearance.show(mapMotion.sheet), project, mapMotion.pose)
  // While a person draws nothing is hidden, or a part they put down could vanish.
  return debug.project(() => changes.project(drawing?.isOpen ? presented : filterC4.project(presented)))
}
let scene = projectedScene()
const hosts = pageHosts()
const { host, treeHost, flowsHost, statsHost, revisionBox, searchRoot, detailsHost, zoomHost, hierarchyContent, hierarchyToggle } = hosts
const flowList = createFlowList()
const map = createMap(host)
const highlights = createMapHighlights(map)
const editProject = bindProjectPencil(map, data.edit, () => revisionControl.live && !drawing?.isOpen ? project : undefined)
const emptyState = createEmptyState(hosts.emptyHost, data.storeDrawing && (() => draw()))
if (data.add !== undefined) createAddControl(document.getElementById('add')!, data.add)
const shell = createWebShell(document.body, hierarchyContent, hierarchyToggle, detailsHost, map.svg)
const tip = createTip(host)
const pins = createPins(host, id => map.anchorOf(id), id => toggleTask(id, 'pin'), tip, () => pinArea(hosts, island.top))
const island = createWorkIsland(host, { toggleTask: pin => toggleTask(pin.taskId, { chip: pin }), showStatuses: pins.show, paintTaskHighlights: paintMapState }, tip)
const hierarchy = createHierarchy(treeHost, select, () => drawing?.defaultNames)
const draftList = bindDraftList(document.getElementById('draft-control')!, { open: openDraft, draw })
/** Tags in focus decide what stays clear on the map, and without them the open draft. While a person draws everything does. */
function paintFocus(tags: MapFocus | undefined): void {
  const focus = drawing?.isOpen ? undefined : tags ?? draftFocus(selection, world)
  map.focusOn(focus)
  pins.focusOn(focus)
}
const tagFocus = bindTagFocus(world, opened.tagFocus, paintFocus, () => {
  syncUrl()
  paintDetailsState()
})
const themeControl = bindThemeControl(document.getElementById('theme') as HTMLDetailsElement, opened.theme, boot.themes, syncUrl)
let hudVisible = opened.hudVisible
shell.setHud(hudVisible)
let activeFlows: WebFlowRef[] = opened.flows
const initial = shell.mobile || boot.revision !== null || selection.kind !== 'none' ? undefined : initialSystem(world)
if (initial !== undefined) selection = selectOne(initial.representationId)
/** Tasks activated from pins or chips, in activation order; selection is independent and this order supplies its deactivation fallback. */
let activeTaskIds: string[] = selection.kind === 'task' ? [selection.id] : []
let detailsTab: DetailsTab = opened.tab
/** The map as the server has it. While a person draws, the page shows their drawing instead. */
let stored: WebPayload = boot
function receiveWorld(payload: WebPayload, reset = false): void {
  stored = payload
  if (!drawing?.isOpen) applyWorld(payload, reset)
}
const revisionControl = createRevisionControl({
  box: revisionBox, body: document.body, boot, data,
  applyRevision: payload => receiveWorld(payload, true), applyWorld: receiveWorld,
  applyWork(payload) { stored = { ...stored, ...payload }; applyWork(payload) },
})
const authoring = createAuthoring(data, {
  live: () => revisionControl.live && !drawing?.isOpen, world: () => world, repaint: () => paintViewState(),
  deselect, select: id => select(id, false, 'map'), showStoredWorld: () => revisionControl.showStoredWorld(),
})
const recordPanes = createRecordPanes({ host: detailsHost, writes: authoring, onSelect: select, onStep: selectFlowStep, onToggleFlow: flow => toggleFlow(flow), onToggleTag: tagFocus.toggle })
const source = createSourceControl({
  host: detailsHost, initialFile: opened.file, initialLine: opened.line,
  element: () => worldElement(primarySelection(selection)), readCode: data.readCode, readSource: data.readSource,
  revision: () => revisionControl.selected, from: () => revisionControl.from, comparison: () => revisionControl.comparison?.components[primarySelection(selection) ?? ''], repaint: paintViewState,
})
createProjectSettings(data)
const review = createProjectReview({ world: () => world, revision: () => revisionControl.selected, data,
  navigate(id, file, line) { select(id); if (file !== undefined) source.open(file, line) },
})
const taskDiff = createTaskDiffControl({
  host: detailsHost, world: () => world, readDetails: data.readTask, readDiff: data.readTaskDiff,
  repaint: paintViewState, select, openFlow(id) { markdownSession.clearHistory(); activeFlows = [{ id }]; activeTaskIds = []; showFlows() },
})
const markdownSession = bindMarkdownDetailsSession({
  detailsHost, getWorld: () => world, getTasks: () => work.items, uploadAsset: data.uploadAsset,
  hasUnsavedWrite: () => hasUnsavedWriteChanges(detailsHost), mayLeaveWrite: () => mayLeaveWriteView(detailsHost),
  isFileReaderOpen: () => source.file !== undefined,
  captureState: () => ({ selection, detailsTab, activeFlows: [...activeFlows], activeTaskIds: [...activeTaskIds] }),
  restoreState(state) {
    source.clear()
    ;({ selection, detailsTab, activeFlows, activeTaskIds } = state)
    paintViewState()
    cameraFocus.onSelection()
  },
  navigateTarget(target) {
    if (target.kind === 'task') applyTaskSelection(openWorkSelection(activeTaskIds, target.id))
    else if (target.kind === 'flow') { activeFlows = [{ id: target.id }]; activeTaskIds = []; showFlows() }
    else select(target.representationId, false, 'panel')
  },
})
const viewport = (): MapFrame => measureFrame(hosts, hudVisible)
emptyState.paint(world, project, !revisionControl.live) // Before the first fit; a published view hides the page's notice.
const camera = createCameraSession({
  frame: viewport, bounds: () => scene.bounds,
  focus: (frame, fitted) => fitHighlights(scene, changes.targets(), frame, zoomLimits(fitted).max),
  approach: map.approach, readout: zoomHost, host,
  move(view, zoom) {
    const scaleChanged = map.move(view, zoom)
    pins.place(view)
    drawing?.follow()
    return scaleChanged
  },
})
const cameraFocus = createCameraFocus(camera, () => ({ scene, world, selection, flows: activeFlows, tasks: activeTasks() }))
/** A world update's blend: the camera tracks its fit on every frame, through the last, instead of refitting a selection. */
let following = false
function worldElement(id: string | undefined): AnnotatedElement | undefined { return id === undefined ? undefined : world.elements.find(element => element.representationId === id) }
function workItem(id: string | undefined): WorkItem | undefined { return id === undefined ? undefined : work.items.find(item => item.id === id) }

function syncUrl(): void {
  const query = writeView({
    ...currentMapControls(), selection: drawing?.linked ?? selection, flows: activeFlows, tab: detailsTab, tagFocus: tagFocus.focus,
    theme: themeControl.mode, hudVisible,
    ...(revisionControl.selected === undefined ? {} : { revision: revisionControl.selected }),
    ...(revisionControl.from === undefined ? {} : { from: revisionControl.from }),
    ...(source.file === undefined ? {} : { file: source.file }),
    ...(source.line === undefined ? {} : { line: source.line }),
    ...embeddingEntries(opened),
  }, world, work.items, location.pathname, revisionControl.comparison, boot.themes)
  history.replaceState(null, '', `${location.pathname}${query}`)
}

function currentMapControls() { return { mapView: mapMotion.view, hiddenFilters: filterC4.hidden } }
function rememberMapControls(): void { saveMapControls(currentMapControls(), localStorage); syncUrl() }
const activeTasks = () => activeTaskIds.map(workItem).filter(item => item !== undefined)
function paintMapState(): void {
  const task = selection.kind === 'task' ? workItem(selection.id) : undefined
  map.changes(changes.marks())
  tagFocus.paint() // Calls paintFocus, which also lights an open draft.
  highlights.paint(selection, world, activeFlows, island.tasksShown ? activeTasks() : [])
  pins.activate(activeTaskIds, task?.id)
  island.activate(activeTaskIds, task?.id)
}

function paintViewState(commitUrl = true): void {
  if (commitUrl) syncUrl()
  changes.update(world, revisionControl.comparison, revisionControl.selected, primarySelection(selection))
  paintMapState()
  hierarchy.paint(world, selectedArchitecture(selection), revisionControl.comparison, changes.enabled)
  flowList.paint(flowsHost, world, activeFlows, toggleFlow, {
    title: 'Actors', selectedIds: selectedArchitecture(selection), onSelectActor: select,
  })
  paintHeaderSummary(statsHost, world, project)
  draftList.paint(world, selectedDraft(selection, world), drawing !== undefined && revisionControl.live)
  paintDetailsState()
  appearance.sync()
  shell.paint(selection)
}

function paintDetailsState(): void {
  const task = selection.kind === 'task' ? workItem(selection.id) : undefined
  const selectedId = primarySelection(selection)
  changes.prepareDetails(detailsHost, selectedId, detailsTab, source.file)
  const selected = worldElement(selectedId)
  const paintedReader = source.paint(selected) || taskDiff.paint(task)
  paintFlowReturn(detailsHost, activeFlows.at(-1), selection.kind === 'flow', world, select, showFlows, source.file !== undefined)
  markdownSession.paintReturnButton()
  const focusTags = tagFocus.focus.focused
  if (paintedReader || drawing?.paintPane(selection, { onSelect: select, activeFlows, onToggleFlow: toggleFlow })) return
  if (recordPanes.paint(selection, world, { activeFlows, focusTags })) return
  const inspected = inspectSelection(selectedId, world, sheet.zones)
  if (inspected === undefined) return
  paintDetails(detailsHost, inspected, {
    world, comparison: revisionControl.comparison,
    onSelect: select,
    onToggleFlow: flow => toggleFlow(flow, selected?.representationId),
    activeFlows, focusTags, onToggleTag: tagFocus.toggle,
    tab: detailsTab, onTab: tab => { detailsTab = tab; paintViewState() },
    code: detailsTab === 'how' && revisionControl.comparison === undefined ? source.code() : [],
    onSource: source.open,
    workGroups: selected?.kind === 'component' ? elementWorkGroups(work, selected.representationId, world) : [],
    onTask: toggleTask,
  }, authoring.paneWrites(selected?.id))
}

function select(id: string, additive = false, origin: 'panel' | 'map' = 'panel'): void {
  if (draftWithId(id, world) !== undefined) { openDraft(id); return }
  if (!isKnownArchitecture(id, world, sheet.zones) || !mayLeaveWriteView(detailsHost)) return
  markdownSession.clearHistory()
  source.clear()
  const next = origin === 'map' ? selectMapArchitecture(selection, id, additive, world)
    : selectArchitecture(selection, id, additive, world.groups)
  detailsTab = detailsTabAfterSelection(detailsTab, primarySelection(selection), primarySelection(next), comparisonDefaultTab(revisionControl.comparison?.components[worldElement(primarySelection(next))?.id ?? '']))
  selection = next.kind === 'none' ? drawing?.resting ?? noSelection : next
  camera.touched = true
  paintViewState()
  if (origin === 'panel') cameraFocus.onArchitecture(selectedArchitecture(selection))
}

/** Closes what a person was reading: the open file, the way back, and the flows and tasks that light their parts. */
function closeReading(): void {
  markdownSession.clearHistory()
  source.clear()
  activeFlows = []
  activeTaskIds = []
}

function openDraft(id: string): void {
  if (!mayLeaveWriteView(detailsHost)) return
  closeReading()
  selection = { kind: 'draft', id }
  camera.touched = true
  paintViewState()
  cameraFocus.onSelection()
}

type TaskOrigin = 'pin' | 'navigation' | { chip: WorkPin }
function applyTaskSelection(next: ReturnType<typeof toggleWorkSelection>, origin: TaskOrigin = 'navigation'): void {
  if (!mayLeaveWriteView(detailsHost)) return
  closeReading()
  activeTaskIds = next.active
  const handledByHost = embedBridge.openTask(next.selected, work.items)
  // Backlog covers the component pane temporarily. Keep its selection and tab for the return.
  if (!handledByHost) selection = next.selected === undefined ? noSelection : selectTask(next.selected)
  else if (selection.kind !== 'architecture') selection = noSelection
  camera.touched = true
  if (origin === 'pin') camera.hold()
  paintViewState()
  if (typeof origin === 'object' && origin.chip.taskId === next.selected) {
    const view = pins.cameraForBadge(origin.chip.key, taskPinTarget(hosts, island.top))
    if (view) camera.navigate(view)
  } else if (!handledByHost && origin === 'navigation') cameraFocus.onActiveTasks()
}

function toggleTask(id: string, origin: TaskOrigin = 'navigation'): void {
  applyTaskSelection(toggleWorkSelection(activeTaskIds, selection.kind === 'task' ? selection.id : undefined, id), origin)
}

function deselect(): void {
  if (!mayLeaveWriteView(detailsHost)) return
  closeReading()
  selection = drawing?.resting ?? noSelection
  paintViewState()
}

const searchControl = createSearchSession({
  root: searchRoot, elements: world.elements, groups: world.groups, tasks: work.items, viewport,
  clearSource: source.clear, anchorOf: id => map.anchorOf(id), openHostSearch: backlogSearchRequest(window),
  taskElements: task => touchedElements(task, world),
  openTask: id => applyTaskSelection(openWorkSelection(activeTaskIds, id)),
  snapshot: () => ({ selection, camera: { ...camera.current }, touched: camera.touched, detailsTab }),
  previewMap(ids, nextCamera) {
    if (nextCamera !== undefined) { camera.navigate(nextCamera); camera.touched = true }
    map.select(ids ?? selectedArchitecture(selection))
  },
  apply(next, commitUrl) {
    // An accepted result is a new selection. A refused one leaves the map as it was before the search previewed it.
    if (commitUrl && !mayLeaveWriteView(detailsHost)) { paintMapState(); return }
    if (commitUrl) markdownSession.clearHistory()
    const previousId = primarySelection(selection)
    ;({ selection, detailsTab } = next)
    if (commitUrl && previousId !== primarySelection(selection)) {
      detailsTab = comparisonDefaultTab(revisionControl.comparison?.components[worldElement(primarySelection(selection))?.id ?? ''])
    }
    camera.touched = next.touched
    if (!commitUrl) camera.navigate(next.camera)
    paintViewState(commitUrl)
    if (commitUrl) cameraFocus.onArchitecture(selectedArchitecture(selection))
  },
})

function showFlows(): void {
  if (!mayLeaveWriteView(detailsHost)) return
  source.clear()
  selection = flowSelection(activeFlows)
  paintViewState()
  cameraFocus.onArchitecture([...flowHighlight(activeFlows, world).routes])
}

function selectFlowStep(step: number | undefined): void {
  activeFlows = activeFlows.map((flow, index) => index === activeFlows.length - 1 ? { ...flow, step } : flow)
  paintViewState()
  cameraFocus.onArchitecture(flowFocus(activeFlows, world))
}

function toggleFlow(flow: FlowRef, returnTo?: string): void {
  if (!mayLeaveWriteView(detailsHost)) return
  markdownSession.clearHistory()
  activeFlows = toggleFlowActivation(activeFlows, flow, returnTo)
  activeTaskIds = []
  showFlows()
}

bindMapPointer(host, map, {
  orbiting: () => mapMotion.view === 'layers', hold: camera.hold, zoom: camera.zoomAt, pan: camera.panBy, glide: camera.glide,
  orbit(dx, dy) { camera.touched = true; mapAnimator.orbit(dx, dy) },
  select: (id, additive) => select(id, additive, 'map'), deselect,
  editProject, tool: () => drawing?.mapTool,
})

function toggleHud(): void {
  hudVisible = !hudVisible
  if (!hudVisible) { tagFocus.close(); draftList.close() }
  shell.setHud(hudVisible); camera.refit(); syncUrl()
}

/** An embedding page opens another view in place, from the same query string the URL carries. */
function openView(search: string): void {
  if (drawing?.isOpen) return
  const next = readView({ search, pathname: location.pathname }, world, work.items, boot.revisions, themeControl.mode, revisionControl.comparison, currentMapControls(), boot.themes)
  if (next.hudVisible !== hudVisible) toggleHud()
  closeReading()
  selection = next.selection
  activeFlows = next.flows
  tagFocus.restore(next.tagFocus)
  activeTaskIds = selection.kind === 'task' ? [selection.id] : []
  detailsTab = next.tab
  filterC4.setHidden(next.hiddenFilters)
  mapAnimator.choose(next.mapView)
  repaintScene(false)
  saveMapControls(currentMapControls(), localStorage)
  paintViewState()
  if (next.file !== undefined) source.open(next.file, next.line)
  cameraFocus.onSelection()
}

/** A changed map is fitted again until the person moves the camera. While they draw, it stays where it is. */
const followsMap = (): boolean => !camera.touched && !drawing?.isOpen
/** Reads the pane frame before painting (so it forces no layout), reprojects from one pose, then fits a mode transition or keeps an orbited map centred; highlights are applied again only when the paint asks. */
function repaintScene(fit: boolean): void {
  const frame = viewport()
  const before = centreOf(scene.bounds)
  scene = projectedScene()
  const after = centreOf(scene.bounds)
  paintMapView(mapMotion.view)
  const rehighlight = debug.paint(() => map.paint(scene))
  pins.paint(currentPins.filter(pin => map.anchorOf(pin.elementId) !== undefined))
  const fitted = camera.refitTo(frame)
  if (fit && (mapMotion.morphing || following)) {
    if (followsMap()) camera.frame(fitted, 1)
  } else if (fit) {
    const focus = mapMotion.view === 'layers' ? undefined : fitArchitecture(scene, world, selectedArchitecture(selection), frame)
    camera.frame(focus === undefined ? fitted : pan(focus, frame.x, frame.y), mapMotion.framing)
    camera.touched = focus !== undefined
  } else camera.track(pan(camera.current, (before.x - after.x) * camera.current.k, (before.y - after.y) * camera.current.k))
  following = mapMotion.morphing
  camera.paint()
  if (rehighlight) paintMapState()
}

const mapAnimator = createMapAnimator(mapMotion, repaintScene)
const paintMapView = bindMapView(document.getElementById('map-view')!, view => {
  mapAnimator.choose(view)
  rememberMapControls()
})
paintMapView(mapMotion.view)

function draw(draft?: ArchitectureDraft): void {
  if (mayLeaveWriteView(detailsHost)) drawing?.start(draft)
}
if (authoring.storeDrawing !== undefined) drawing = createDrawing({
  host, detailsHost, map, camera, motion: mapMotion, animator: mapAnimator, isPhone: () => shell.mobile, onToggle: closeReading,
  selection: () => selection, stored: () => stored, store: authoring.storeDrawing,
  show(payload, next) { selection = next; applyWorld(payload) },
})

bindChromeActions({
  tags: () => { if (hudVisible && !drawing?.isOpen) tagFocus.open() },
  hud: toggleHud,
  layers: () => { if (!drawing?.isOpen) { mapAnimator.toggleLayers(); rememberMapControls() } },
  debug: debug.toggle,
  ...cameraActions(camera),
  deselect,
})

function applyWorld(payload: WebPayload, reset = false): void {
  mapMeta = { generation: payload.generation, timings: payload.timings }
  world = payload.world
  tagFocus.setWorld(world)
  changes.update(world, payload.comparison, payload.revision?.id, primarySelection(selection))
  work = payload.work
  sheet = payload.sheet
  project = payload.project ?? undefined
  currentPins = payload.pins
  emptyState.paint(world, project, !revisionControl.live) // Before measuring, so the fit leaves the card's new space.
  mapAnimator.retarget(sheet)
  scene = projectedScene()
  const fitted = camera.refitTo(viewport())
  // A settling sheet is followed from where the camera is; an instant change flies to the new fit.
  const settle = () => mapMotion.morphing ? camera.frame(fitted, 0) : camera.navigate(fitted)
  if (reset) {
    closeReading()
    hierarchy.reset()
    selection = retainAcrossRevisions(selection, world)
    if (!new URLSearchParams(location.search).has('tab')) {
      detailsTab = comparisonDefaultTab(payload.comparison?.components[worldElement(primarySelection(selection))?.id ?? ''])
    } else if (detailsTab === 'tasks') detailsTab = 'what'
    settle()
    camera.touched = false
  } else {
    if (followsMap()) settle()
    activeTaskIds = activeTaskIds.filter(id => workItem(id) !== undefined)
    activeFlows = retainFlows(activeFlows, world)
    if (selection.kind === 'flow') selection = flowSelection(activeFlows)
    selection = retainLiveSelection(selection, world, sheet.zones, work.items)
  }
  taskDiff.invalidate()
  markdownSession.refreshRecords()
  paintWorld()
  searchControl.update(world.elements, world.groups, work.items)
}
/** Repaints only the optional Backlog layer; map projection, painting and camera state stay unchanged. */
function applyWork(payload: WebWorkPayload): void {
  work = payload.work
  currentPins = payload.pins
  markdownSession.refreshRecords()
  const selected = worldElement(primarySelection(selection))
  const hasTasks = selected?.kind === 'component'
    && elementWorkGroups(work, selected.representationId, world).length > 0
  detailsTab = detailsTabAfterWork(detailsTab, hasTasks)
  activeTaskIds = activeTaskIds.filter(id => workItem(id) !== undefined)
  selection = retainLiveSelection(selection, world, sheet.zones, work.items)
  pins.paint(currentPins.filter(pin => map.anchorOf(pin.elementId) !== undefined))
  island.paint(payload.pins, work)
  paintViewState()
  searchControl.updateTasks(work.items)
}
function paintWorld(): void {
  review.refresh()
  debug.paint(() => map.paint(scene))
  revisionControl.paintProjectEdit(map.svg)
  pins.paint(currentPins.filter(pin => map.anchorOf(pin.elementId) !== undefined))
  island.paint(currentPins, work)
  camera.paint()
  paintViewState()
  source.restore()
}
const embedBridge = bindEmbeddedHost(window, {
  camera, savedCamera: reload?.camera, openView,
  clearTask: () => { activeTaskIds = []; paintViewState() }, setTheme: mode => themeControl.select(mode, false),
})
paintWorld()
if (!reload && opened.selection.kind !== 'none') cameraFocus.onSelection()
