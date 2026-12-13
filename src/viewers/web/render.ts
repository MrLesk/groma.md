import { comparisonDefaultTab } from './comparison/details.ts'
import { createComparisonControl } from './comparison/control.ts'
import { createProjectSettings } from './settings/control.ts'
import { createProjectReview } from './review/control.ts'
import type { ProjectProfile } from '../../project-profile.ts'
import type { AnnotatedElement, WorkItem } from '../../types.ts'
import { elementWorkGroups, touchedElements } from '../../work/pins.ts'
import type { FlowRef } from '../flows.ts'
import { createAddControl } from './chrome/add.ts'
import { createEmptyState } from './chrome/empty.ts'
import { createMapDebugPanel } from './chrome/map-debug.ts'
import { bindMapView, readSavedMapControls, saveMapControls } from './chrome/map-view.ts'
import { bindC4Filter } from './chrome/c4-filter.ts'
import { bindTagFocus } from './tags/tag-focus.ts'
import { measureFrame, type MapFrame } from './chrome/frame.ts'
import { bindChromeActions, cameraActions, createWebShell, pageHosts } from './chrome/shell.ts'
import { bindThemeControl, readSavedTheme } from './chrome/theme-control.ts'
import { paintHeaderSummary } from './chrome/stats.ts'
import { createWebDataSource, openWebBoot } from './data.ts'
import { bindEmbeddedHost } from './embedding.ts'
import { createFlowList } from './flow/list.ts'
import { flowFocus, flowHighlight, flowSelection, retainFlows, toggleFlowActivation, type WebFlowRef } from './flow/state.ts'
import { paintFlowReturn, paintFlowDetails } from './flow/reader.ts'
import { fitArchitecture, fitHighlights, pan, zoomLimits } from './iso/camera/camera.ts'
import { createMap } from './iso/painting/map.ts'
import { createMapHighlights } from './iso/highlights.ts'
import { bindMapPointer } from './iso/camera/pointer.ts'
import { createCameraSession } from './iso/camera/session.ts'
import { presentScene, createMapAnimator, createMapMotion } from './iso/view-motion/presentation.ts'
import { paintGroup } from './organisms/group-details.ts'
import { paintRelationship } from './organisms/relationship-details.ts'
import { paintSelection } from './organisms/selection-details.ts'
import { detailsTabAfterSelection, detailsTabAfterWork, type DetailsTab, inspectSelection, paintDetails } from './organisms/details.ts'
import { createHierarchy } from './organisms/hierarchy.ts'
import { hasUnsavedWriteChanges, mayLeaveWriteView } from './organisms/write-view.ts'
import { bindMarkdownDetailsSession } from './markdown/details-history.ts'
import { createPins } from './work/pins.ts'
import { createTip } from './organisms/tip.ts'
import { createProjectEditor } from './project/editor.ts'
import { createAuthoring } from './authoring.ts'
import { createAppearancePreview } from './editing/appearance-preview.ts'
import { createRevisionControl } from './revision/control.ts'
import { createSearchSession } from './search/session.ts'
import { createWorkIsland } from './work/island.ts'
import { openWorkSelection, toggleWorkSelection } from './work/selection.ts'
import type { WebBootPayload, WebPayload, WebWorkPayload } from './payload.ts'
import { isKnownArchitecture, noSelection, primarySelection, primarySystem, retainLiveSelection, retainSelection, selectArchitecture, selectMapArchitecture, selectOne, selectedArchitecture, selectTask, type Selection } from './selection.ts'
import { createSourceControl } from './source/control.ts'
import { createTaskDiffControl } from './task-diff/control.ts'
import { readView, writeView } from './url.ts'
const boot = openWebBoot(JSON.parse(document.getElementById('world')!.textContent!) as WebBootPayload, location)
const data = createWebDataSource(boot)
let world = boot.world
let work = boot.work
let sheet = boot.sheet
let project: ProjectProfile | undefined = boot.project ?? undefined
let currentPins = boot.pins
let mapMeta = { generation: boot.generation, timings: boot.timings }
const opened = readView(location, world, work.items, boot.revisions, readSavedTheme(localStorage, boot.themes), boot.comparison, readSavedMapControls(localStorage), boot.themes)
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
function projectedScene() {
  return debug.project(() => changes.project(filterC4.project(presentScene(appearance.show(mapMotion.sheet), project, mapMotion.pose))))
}
let scene = projectedScene()
const hosts = pageHosts()
const { host, treeHost, flowsHost, statsHost, revisionBox, searchRoot, detailsHost, zoomHost, hierarchyContent, hierarchyToggle } = hosts
const flowList = createFlowList()
const map = createMap(host)
const highlights = createMapHighlights(map)
const edit = data.edit
const projectEditor = edit === undefined ? undefined : createProjectEditor(input => edit({ id: 'project', ...input }))
const emptyState = createEmptyState(hosts.emptyHost)
if (data.add !== undefined) createAddControl(document.getElementById('add')!, data.add)
const shell = createWebShell(document.body, hierarchyContent, hierarchyToggle, detailsHost, map.svg)
const tip = createTip(host)
const pins = createPins(host, id => map.anchorOf(id), id => toggleTask(id, 'pin'), tip)
const island = createWorkIsland(host, { toggleTask, showStatuses: pins.show, paintTaskHighlights: paintMapState }, tip)
const hierarchy = createHierarchy(treeHost, select)
const tagFocus = bindTagFocus(world, opened.tagFocus, { map, pins }, () => {
  const outside = selectedArchitecture(selection).some(id => !isKnownArchitecture(id, tagFocus.navigation, sheet.zones))
  if (outside && !hasUnsavedWriteChanges(detailsHost)) deselect()
  else paintViewState()
  focusOpened(selection.kind)
})
const themeControl = bindThemeControl(document.getElementById('theme') as HTMLDetailsElement, opened.theme, boot.themes, syncUrl)
let hudVisible = opened.hudVisible
shell.setHud(hudVisible)
let activeFlows: WebFlowRef[] = opened.flows
if (boot.revision === null && selection.kind === 'none' && !tagFocus.targetIds) {
  const initial = primarySystem(world)
  if (initial) selection = selectOne(initial.representationId)
}
/** Tasks activated from pins or chips, in activation order; selection is independent and this order supplies its deactivation fallback. */
let activeTaskIds: string[] = selection.kind === 'task' ? [selection.id] : []
let detailsTab: DetailsTab = opened.tab
const revisionControl = createRevisionControl({
  box: revisionBox, body: document.body, boot, data,
  applyRevision: payload => applyWorld(payload, true), applyWorld, applyWork,
})
const authoring = createAuthoring(host, map, data, {
  live: () => revisionControl.live, world: () => world, repaint: () => paintViewState(),
  deselect, select: id => select(id, false, 'map'), showStoredWorld: () => revisionControl.showStoredWorld(),
})
const source = createSourceControl({
  host: detailsHost, initialFile: opened.file, initialLine: opened.line,
  element: () => worldElement(primarySelection(selection)), readCode: data.readCode, readSource: data.readSource,
  revision: () => revisionControl.selected, from: () => revisionControl.from, comparison: () => revisionControl.comparison?.components[primarySelection(selection) ?? ''], repaint: paintViewState,
})
createProjectSettings(data)
const review = createProjectReview({ world: () => world, revision: () => revisionControl.selected, readSource: data.readSource,
  navigate(id, file, line) { select(id); if (file !== undefined) source.open(file, line) },
})
const taskDiff = createTaskDiffControl({
  host: detailsHost, world: () => world, readDetails: data.readTask, readDiff: data.readTaskDiff,
  repaint: paintViewState, select,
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
    focusOpened(selection.kind)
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
    return scaleChanged
  },
})
/** A world update's blend: the camera tracks its fit on every frame, through the last, instead of refitting a selection. */
let following = false
function worldElement(id: string | undefined): AnnotatedElement | undefined { return id === undefined ? undefined : world.elements.find(element => element.representationId === id) }
function workItem(id: string | undefined): WorkItem | undefined { return id === undefined ? undefined : work.items.find(item => item.id === id) }

function syncUrl(): void {
  const query = writeView({
    ...currentMapControls(), selection, flows: activeFlows, tab: detailsTab, tagFocus: tagFocus.focus,
    theme: themeControl.mode, hudVisible,
    ...(revisionControl.selected === undefined ? {} : { revision: revisionControl.selected }),
    ...(revisionControl.from === undefined ? {} : { from: revisionControl.from }),
    ...(source.file === undefined ? {} : { file: source.file }),
    ...(source.line === undefined ? {} : { line: source.line }),
    ...(opened.inset === undefined ? {} : { inset: opened.inset }),
    ...(opened.embed === undefined ? {} : { embed: opened.embed }),
  }, world, work.items, location.pathname, revisionControl.comparison, boot.themes)
  history.replaceState(null, '', `${location.pathname}${query}`)
}

function currentMapControls() { return { mapView: mapMotion.view, hiddenFilters: filterC4.hidden } }
function rememberMapControls(): void { saveMapControls(currentMapControls(), localStorage); syncUrl() }
/** Applies comparison marks, highlights and task activation from the current selection, flows and active tasks. */
function paintMapState(): void {
  const task = selection.kind === 'task' ? workItem(selection.id) : undefined
  map.changes(changes.marks())
  tagFocus.paintSurfaces()
  const highlighted = island.tasksShown ? activeTaskIds : [] // The task island's switch takes task highlights off the map with the pins.
  highlights.paint(selection, world, activeFlows, highlighted.map(id => workItem(id)).filter((item): item is WorkItem => item !== undefined))
  pins.activate(activeTaskIds, task?.id)
  island.activate(activeTaskIds, task?.id)
}

function paintViewState(commitUrl = true): void {
  if (commitUrl) syncUrl()
  const task = selection.kind === 'task' ? workItem(selection.id) : undefined
  changes.update(world, revisionControl.comparison, revisionControl.selected, primarySelection(selection))
  paintMapState()
  hierarchy.paint(tagFocus.navigation, selectedArchitecture(selection), revisionControl.comparison, changes.enabled)
  flowList.paint(flowsHost, tagFocus.navigation, activeFlows, toggleFlow, { title: 'Actors', selectedIds: selectedArchitecture(selection), onSelectActor: select })
  paintHeaderSummary(statsHost, tagFocus.navigation, project)
  paintDetailsState(task)
  appearance.sync()
  shell.paint(selection)
}

function paintDetailsState(task: WorkItem | undefined): void {
  const selectedId = primarySelection(selection)
  changes.prepareDetails(detailsHost, selectedId, detailsTab, source.file)
  const activeFlow = activeFlows.at(-1)
  const selected = worldElement(selectedId)
  const paintedReader = source.paint(selected) || taskDiff.paint(task)
  paintFlowReturn(detailsHost, activeFlow, selection.kind === 'flow', world, select, showFlows, source.file !== undefined)
  markdownSession.paintReturnButton()
  if (paintedReader) return
  const flow = world.flows.find(item => item.id === selectedId)
  if (selection.kind === 'flow' && flow !== undefined && activeFlow !== undefined) {
    const reading = { onStep: selectFlowStep, onInspect: select, focusTags: tagFocus.focus.focused, onToggleTag: tagFocus.toggle }
    paintFlowDetails(detailsHost, flow, activeFlow, world, reading, authoring.flowWrites(flow.id))
    return
  }
  const group = world.groups.find(group => group.id === selectedId)
  if (selection.kind === 'architecture' && group !== undefined) {
    paintGroup(detailsHost, group, world, select, tagFocus.focus.focused, tagFocus.toggle, authoring.groupWrites(group.id))
    return
  }
  const several = selectedArchitecture(selection)
  if (paintSelection(detailsHost, several, world, select, authoring.selectionWrites(several))) return
  const relationship = world.relationships.find(row => row.id === selectedId)
  const inspected = inspectSelection(selectedId, world, sheet.zones)
  if (relationship !== undefined) {
    paintRelationship(detailsHost, relationship, world, select, authoring.relationWrites)
  } else if (inspected !== undefined) {
    paintDetails(detailsHost, inspected, {
      world, comparison: revisionControl.comparison,
      onSelect: select, onToggleFlow: flow => toggleFlow(flow, selected?.representationId),
      activeFlows, focusTags: tagFocus.focus.focused, onToggleTag: tagFocus.toggle,
      tab: detailsTab, onTab: tab => { detailsTab = tab; paintViewState() },
      code: detailsTab === 'how' && revisionControl.comparison === undefined ? source.code() : [],
      onSource: source.open,
      workGroups: selected?.kind === 'component' ? elementWorkGroups(work, selected.representationId, world) : [],
      onTask: toggleTask,
    }, authoring.paneWrites(selected?.id))
  }
}

function select(id: string, additive = false, origin: 'panel' | 'map' = 'panel'): void {
  if (!isKnownArchitecture(id, world, sheet.zones) || !mayLeaveWriteView(detailsHost)) return
  markdownSession.clearHistory()
  source.clear()
  const next = origin === 'map' ? selectMapArchitecture(selection, id, additive, world)
    : selectArchitecture(selection, id, additive, world.groups)
  detailsTab = detailsTabAfterSelection(detailsTab, primarySelection(selection), primarySelection(next), comparisonDefaultTab(revisionControl.comparison?.components[worldElement(primarySelection(next))?.id ?? '']))
  selection = next
  camera.touched = true
  paintViewState()
  if (origin === 'panel') focusArchitecture(selectedArchitecture(selection))
}

function focusActiveTasks(): void {
  const elementIds = activeTaskIds.flatMap(id => {
    const task = workItem(id)
    return task === undefined ? [] : touchedElements(task, world)
  })
  camera.focus(frame => fitHighlights(scene, elementIds, frame, zoomLimits(camera.fitted).max))
}
function focusArchitecture(ids: readonly string[]): void {
  camera.focus(frame => fitArchitecture(scene, tagFocus.navigation, ids, frame))
}

type TaskOrigin = 'pin' | 'navigation'
function applyTaskSelection(next: ReturnType<typeof toggleWorkSelection>, origin: TaskOrigin = 'navigation'): void {
  if (!mayLeaveWriteView(detailsHost)) return
  markdownSession.clearHistory()
  activeFlows = []
  activeTaskIds = next.active
  source.clear()
  const handledByHost = embedBridge.openTask(next.selected, work.items)
  // Backlog covers the component pane temporarily. Keep its selection and tab for the return.
  if (!handledByHost) selection = next.selected === undefined ? noSelection : selectTask(next.selected)
  else if (selection.kind !== 'architecture') selection = noSelection
  camera.touched = true
  if (origin === 'pin') camera.hold()
  paintViewState()
  if (!handledByHost && origin !== 'pin') focusActiveTasks()
}

function toggleTask(id: string, origin: TaskOrigin = 'navigation'): void {
  applyTaskSelection(toggleWorkSelection(activeTaskIds, selection.kind === 'task' ? selection.id : undefined, id), origin)
}

function deselect(): void {
  if (!mayLeaveWriteView(detailsHost)) return
  markdownSession.clearHistory()
  authoring.cancel()
  source.clear()
  selection = noSelection
  activeTaskIds = []
  activeFlows = []
  paintViewState()
}

const searchControl = createSearchSession({
  root: searchRoot, elements: world.elements, groups: world.groups, tasks: work.items, viewport,
  clearSource: source.clear, anchorOf: id => map.anchorOf(id),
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
    if (commitUrl) focusArchitecture(selectedArchitecture(selection))
  },
})

function showFlows(): void {
  if (!mayLeaveWriteView(detailsHost)) return
  source.clear()
  selection = flowSelection(activeFlows)
  paintViewState()
  focusArchitecture([...flowHighlight(activeFlows, world).routes])
}

function selectFlowStep(step: number | undefined): void {
  activeFlows = activeFlows.map((flow, index) => index === activeFlows.length - 1 ? { ...flow, step } : flow)
  paintViewState()
  focusArchitecture(flowFocus(activeFlows, world))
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
  editProject: () => { if (revisionControl.live && project !== undefined) projectEditor?.open(project) },
})
map.svg.addEventListener('keydown', event => {
  if (!map.isProjectEdit(event.target) || (event.key !== 'Enter' && event.key !== ' ')) return
  event.preventDefault()
  if (revisionControl.live && project !== undefined) projectEditor?.open(project)
})

function toggleHud(): void {
  hudVisible = !hudVisible
  if (!hudVisible) tagFocus.close()
  shell.setHud(hudVisible); camera.refit(); syncUrl()
}

/** Frames what a view shows: all that its focused tags select; without tags its task, flow step or selection, or the whole sheet when it names none. */
function focusOpened(kind: Selection['kind']): void {
  const targets = tagFocus.targetIds
  if (targets) focusArchitecture(targets)
  else if (kind === 'task') focusActiveTasks()
  else if (kind === 'architecture') focusArchitecture(selectedArchitecture(selection))
  else if (kind === 'flow') focusArchitecture(flowFocus(activeFlows, world))
  else camera.refit()
}
/** An embedding page opens another view in place, from the same query string the URL carries. */
function openView(search: string): void {
  const next = readView({ search, pathname: location.pathname }, world, work.items, boot.revisions, themeControl.mode, revisionControl.comparison, currentMapControls(), boot.themes)
  if (next.hudVisible !== hudVisible) toggleHud()
  markdownSession.clearHistory()
  source.clear()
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
  focusOpened(selection.kind)
}
const sceneCentre = (bounds: typeof scene.bounds) => ({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 })

/** Reads the pane frame before painting (so it forces no layout), reprojects from one pose, then fits a mode transition or keeps an orbited map centred; highlights are applied again only when the paint asks. */
function repaintScene(fit: boolean): void {
  const frame = viewport()
  const before = sceneCentre(scene.bounds)
  scene = projectedScene()
  const after = sceneCentre(scene.bounds)
  paintMapView(mapMotion.view)
  const rehighlight = debug.paint(() => map.paint(scene))
  pins.paint(currentPins.filter(pin => map.anchorOf(pin.elementId) !== undefined))
  const fitted = camera.refitTo(frame)
  if (fit && (mapMotion.morphing || following)) {
    if (!camera.touched) camera.frame(fitted, 1)
  } else if (fit) {
    const targets = tagFocus.targetIds ?? (mapMotion.view === 'layers' ? [] : selectedArchitecture(selection))
    const focus = fitArchitecture(scene, tagFocus.navigation, targets, frame)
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

bindChromeActions({
  tags: () => { if (hudVisible) tagFocus.open() },
  hud: toggleHud,
  layers: () => { mapAnimator.toggleLayers(); rememberMapControls() },
  debug: debug.toggle,
  ...cameraActions({ zoomBy: camera.zoomBy, refit: () => focusOpened('none') }),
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
    markdownSession.clearHistory()
    authoring.cancel()
    source.clear()
    hierarchy.reset()
    activeTaskIds = []
    activeFlows = []
    // Another revision keeps a selected element or group. A relationship's id is its position in that revision, so it is dropped.
    selection = retainSelection(selection, id => worldElement(id) !== undefined || world.groups.some(group => group.id === id))
    if (!new URLSearchParams(location.search).has('tab')) {
      detailsTab = comparisonDefaultTab(payload.comparison?.components[worldElement(primarySelection(selection))?.id ?? ''])
    } else if (detailsTab === 'tasks') detailsTab = 'what'
    settle()
    camera.touched = false
  } else {
    if (!camera.touched) settle()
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
  authoring.refresh()
  pins.paint(currentPins.filter(pin => map.anchorOf(pin.elementId) !== undefined))
  island.paint(currentPins, work)
  camera.paint()
  paintViewState()
  source.restore()
}
const embedBridge = bindEmbeddedHost(window, { camera, openView, clearTask: () => { activeTaskIds = []; paintViewState() }, setTheme: mode => themeControl.select(mode, false) })
paintWorld()
if (!embedBridge.restoredCamera) focusOpened(opened.selection.kind)
