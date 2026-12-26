import type { Comparison } from '../../../../history/comparison.ts'
import type { Point } from '../../../../types.ts'
import { layerLabelsSvg, layerPlanesSvg } from './layer-planes.ts'
import type { LayeredScene } from '../projection/separation.ts'
import type { Camera } from '../camera/camera.ts'
import { type CameraView, createCameraLayer } from '../camera/layer.ts'
import { draftNames } from './drafts.ts'
import { createGlows } from './glow.ts'
import { buildingsSvg, facadeDefs } from './buildings.ts'
import { islandsSvg, sheetSvg, slabsSvg } from './ground.ts'
import { routesSvg } from './routes.ts'
import { createGrid } from '../grid.ts'
import { DEFAULT_PROJECTION } from '../projection/project.ts'
import { weightAt } from './scale.ts'
import { HOVERABLE, mapDefs, patternAttributes } from './style.ts'
import { patch, svg } from './svg.ts'
import { surfaceLabelStep } from './text.ts'

interface RouteNode {
  group: SVGGElement
  ids: string[]
  source: string
  target: string
}

/** What stays clear while the rest of the map steps back, for the tags in focus or for an open draft. */
export interface MapFocus {
  draft?: boolean
  lit: ReadonlySet<string>
  /** The surfaces that lit elements stand on. */
  parents: ReadonlySet<string>
}

export interface IsoMap {
  svg: HTMLElement
  /** Covers the map while a drag moves it: the cover shows the grabbing cursor and takes the hit tests, so no map element restyles. */
  dragging(active: boolean): void
  /** Applies the camera and reports whether its compositor scale changed. */
  move(camera: Camera, zoomRatio: number): boolean
  /** Navigation is about to head for `destination`; a zoom-out draws it first, as the camera layer explains. */
  approach(destination: Camera, zoomRatio: number): void
  /**
   * Draws the scene into the existing layers, reusing their elements; a repaint counts as map motion. Returns true
   * when the highlights must be applied again: elements were created or removed, or the routes and surfaces they
   * read changed.
   */
  paint(scene: LayeredScene): boolean
  /** An empty layer over the map, in its coordinates, for what hangs at the pointer. It takes no clicks. */
  readonly overlay: SVGGElement
  /** Lights what would take the thing that hangs at the pointer: a part by its id, or a shared island by its key. */
  lightTaking(id: string | undefined): void
  /** Dims the parts that hang at the pointer, with their connections, while the map still draws them where they stood. */
  lift(ids: ReadonlySet<string>): void
  /** Marks a selected group's zone, or the selected elements and routes in an ordered selection. */
  select(ids: readonly string[]): void
  changes(comparison: Comparison | undefined): void
  /** Outlines the elements the active tasks touch and uniformly accents the routes leaving them; an empty set clears both. */
  mark(ids: ReadonlySet<string>): void
  /** Gives every selected component a breathing glow and softly accents their direct component neighbors. */
  markNeighbors(selected: ReadonlySet<string>, neighbors: ReadonlySet<string>): void
  /** Keeps the lit bodies and their parents, the zones that are lit or hold a lit member and the routes whose two ends are lit; everything else dims. Undefined clears it. */
  focusOn(focus: MapFocus | undefined): void
  /** Lights route ids and direct endpoints; contextual ancestors stay neutral while everything off the path dims. */
  setLitRoutes(litRouteIds: ReadonlySet<string>, onPath: (id: string) => boolean, focusedRouteId?: string): void
  /** What a click on this target selects: the group whose zone it lies on, else the element, route or placement group it belongs to. */
  hitId(target: EventTarget | null): string | undefined
  /** The same for a point of the window. A drag needs it, because the map captures its pointer. */
  idAt(x: number, y: number): string | undefined
  /** True when a click hit nothing but the sheet. */
  isSheet(target: EventTarget | null): boolean
  /** True when a click or key target is the project plate's pencil action. */
  isProjectEdit(target: EventTarget | null): boolean
  /**
   * Where `id` is on the map, near its left corner: the roof of a building, the top of a slab, the surface of a system
   * island or the zone of a stored group. A pin's foot stands on it, and search brings it into view.
   */
  anchorOf(id: string): Point | undefined
}

/** World pixels from a surface's westmost point to a pin's foot. */
const FOOT_INSET = 10

/**
 * The westmost point moved straight right on screen: the two edges meeting at a west corner both run rightwards, so
 * this heads into the surface and the pin stands near its left corner instead of on the edge.
 */
function onSurface(points: readonly Point[]): Point {
  const west = points.reduce((best, point) => (point.x < best.x ? point : best))
  return { x: west.x + FOOT_INSET, y: west.y }
}

/** Separate SVG paint surfaces keep animated routes from repainting the ground and buildings in Safari. */
function paintSurface(name: string, layers: SVGGElement[]) {
  const surface = document.createElement('div')
  surface.className = `paint-surface ${name}`
  const scene = svg('svg', { width: '100%', height: '100%', overflow: 'visible' }, 'scene')
  const world = svg('g', {}, 'world')
  world.append(...layers)
  scene.append(world)
  surface.append(scene)
  return { surface, scene, world }
}

/** What the highlight setters read from the scene besides the drawn elements: each route's ids and ends, what lights each zone, and the surface under each body. */
function highlightInputs(scene: LayeredScene) {
  return {
    routes: scene.routes.map(({ route }) => ({ id: route.id, ids: route.relationshipIds ?? [route.id], source: route.source, target: route.target })),
    zones: scene.zones.map(({ zone: { key, groupId, members } }) => ({ key, litBy: groupId === undefined ? members : [groupId, ...members] })),
    surfaces: [
      ...scene.buildings.map(({ building }) => [building.representationId, building.surface] as const),
      ...scene.slabs.map(({ slab }) => [slab.representationId, slab.island] as const),
    ],
  }
}

/** One fixed grid and one shared camera across ground, routes and foreground paint surfaces. */
export function createMap(host: HTMLElement): IsoMap {
  const root = document.createElement('div')
  root.className = 'map-surface'
  root.setAttribute('role', 'img')
  root.setAttribute('aria-label', 'Architecture map')
  root.tabIndex = 0
  const grid = createGrid()
  const cameraLayer = createCameraLayer({
    drawCamera: view => drawCamera(view),
    moveStarted: () => glows.hide(true),
    settled: () => {
      // A drag held still keeps its hover: the point under the pointer is the drag cover, not the map.
      if (dragCover.hidden) hover(pointer === undefined ? undefined : document.elementFromPoint(pointer.x, pointer.y))
      updateGlows()
      glows.hide(isLifted)
    },
  })
  const layers = {
    sheet: svg('g', {}, 'sheet'),
    islands: svg('g', {}, 'islands'),
    slabs: svg('g', {}, 'slabs'),
    routes: svg('g', {}, 'routes'),
    items: svg('g', {}, 'items'),
    draftNames: svg('g', { 'aria-hidden': 'true' }, 'draft-names'),
    layerLabels: svg('g', {}, 'layer-labels'),
    overlay: svg('g', {}, 'overlay'),
  }
  const ground = paintSurface('ground-surface', [layers.sheet, layers.islands, layers.slabs])
  const routeSurface = paintSurface('route-surface', [layers.routes])
  const foreground = paintSurface('foreground-surface', [layers.items, layers.layerLabels, layers.draftNames])
  // On its own, so that following the pointer repaints nothing of the map below.
  const overlay = paintSurface('overlay-surface', [layers.overlay])
  const definitions = svg('defs')
  foreground.scene.prepend(definitions)
  const paintSurfaces = [ground, routeSurface, foreground, overlay]
  cameraLayer.element.append(...paintSurfaces.map(({ surface }) => surface))
  const glows = createGlows(cameraLayer.element, routeSurface.surface)
  const dragCover = document.createElement('div')
  dragCover.className = 'drag-cover'
  dragCover.hidden = true
  root.append(grid.surface, cameraLayer.element, dragCover)
  host.replaceChildren(root)

  let items = new Map<string, Element>()
  let painted: LayeredScene | undefined
  let draftParts: ReadonlySet<string> | undefined
  let routes = new Map<string, RouteNode>()
  /** Each drawn zone with the ids that light it: its member components and the stored group it draws. */
  let zones: { group: Element; litBy: string[] }[] = []
  let labelStep = surfaceLabelStep(1)
  /** The slab or system island each building and slab stands on, by id. */
  let surfaces = new Map<string, string>()
  /** The scene inputs the current highlights were applied with, as JSON. */
  let highlighted = ''
  /** The element carrying the hover look, and where the mouse last was over the map. */
  let hovered: Element | undefined
  let pointer: Point | undefined
  /** What would take the thing that hangs at the pointer. */
  let taking: Element | undefined
  /** True while drawn parts hang at the pointer. */
  let isLifted = false

  /** Selection and flow focus share one glow per visible body, including their overlapping endpoints. Glows wait while the map moves. */
  const updateGlows = (): void => {
    if (painted === undefined || cameraLayer.moving) return
    const filtered = cameraLayer.element.hasAttribute('data-focus')
    const focused = [...items].filter(([, item]) =>
      (!filtered || item.classList.contains('in-focus')) && item.matches('.component-focus, :is(.building, .slab, .island).focused'))
    glows.show(painted, focused.map(([id]) => id), cameraLayer.drawn)
  }

  /**
   * The hover look is a class on the one hoverable element under a resting mouse. It keeps its element while the map
   * moves and updates when it settles: changing the look of a large island or slab repaints everything drawn over it,
   * which stalls Safari on a zoomed-out map. While something hangs at the pointer, what would take it is lit instead.
   */
  const hover = (target: EventTarget | null | undefined): void => {
    if (cameraLayer.moving) return
    const hoverable = target instanceof Element && !layers.overlay.hasChildNodes()
    const next = hoverable ? target.closest(HOVERABLE) ?? undefined : undefined
    if (next === hovered) return
    hovered?.classList.remove('hovered')
    next?.classList.add('hovered')
    hovered = next
  }

  const hitId = (target: EventTarget | null): string | undefined => {
    if (!(target instanceof Element)) return undefined
    const hit = target.closest<HTMLElement>('[data-group], [data-id]')
    return hit?.dataset.group ?? hit?.dataset.id
  }

  /** Islands and slabs carry the surface titles, the only drawing that depends on the zoom's title step. */
  const drawSurfaces = (scene: LayeredScene, zoom: number): boolean => {
    labelStep = surfaceLabelStep(zoom)
    return [patch(layers.islands, islandsSvg(scene, zoom)), patch(layers.slabs, slabsSvg(scene, zoom))].some(Boolean)
  }

  /** Draws the scene at one zoom's title step; only values that changed are written. Reports whether elements were created or removed. */
  const draw = (scene: LayeredScene, zoom: number): boolean => [
    patch(definitions, [...mapDefs(scene.view), ...facadeDefs(scene)]),
    patch(layers.sheet, [...layerPlanesSvg(scene), ...sheetSvg(scene)]),
    drawSurfaces(scene, zoom),
    patch(layers.items, buildingsSvg(scene)),
    patch(layers.routes, routesSvg(scene)),
    patch(layers.layerLabels, layerLabelsSvg(scene)),
  ].some(Boolean)

  /** The drawn items and routes by id, and the surface under each body, as the highlight setters read them. */
  const index = (inputs: ReturnType<typeof highlightInputs>): void => {
    items = new Map([layers.islands, layers.slabs, layers.items].flatMap(group =>
      [...group.querySelectorAll<SVGGElement>('[data-id]')].map(item => [item.dataset.id!, item] as const)))
    // A stored group is marked by its id on its zone.
    for (const layer of [layers.islands, layers.slabs]) {
      for (const zone of layer.querySelectorAll<SVGGElement>('.zone[data-group]')) items.set(zone.dataset.group!, zone)
    }
    const groups = new Map([...layers.routes.querySelectorAll<SVGGElement>('g.route')]
      .map(group => [group.dataset.id!, group]))
    routes = new Map()
    for (const route of inputs.routes) {
      const entry = { group: groups.get(route.id)!, ids: route.ids, source: route.source, target: route.target }
      for (const id of route.ids) routes.set(id, entry)
    }
    const zoneGroups = new Map([layers.islands, layers.slabs].flatMap(group =>
      [...group.querySelectorAll<SVGGElement>('[data-zone]')].map(zone => [zone.dataset.zone!, zone] as const)))
    zones = inputs.zones.flatMap(zone => {
      const group = zoneGroups.get(zone.key)
      return group === undefined ? [] : [{ group, litBy: zone.litBy }]
    })
    surfaces = new Map(inputs.surfaces)
  }

  const drawDraftNames = (zoom: number): void => {
    if (painted && draftParts) patch(layers.draftNames, draftNames(painted, draftParts, zoom))
    else if (layers.draftNames.hasChildNodes()) patch(layers.draftNames, [])
  }

  /** Writes the SVG for a camera: surface titles at its zoom's step, glows, world transforms, stroke weight and pattern attributes. */
  const drawCamera = ({ camera, zoomRatio }: CameraView): void => {
    // Surface titles move to the settled zoom's step through the same painters; only their attributes change.
    if (painted !== undefined && surfaceLabelStep(camera.k) !== labelStep) drawSurfaces(painted, camera.k)
    drawDraftNames(camera.k)
    glows.move(camera)
    for (const { world } of paintSurfaces) {
      world.setAttribute('transform', `translate(${camera.x} ${camera.y}) scale(${camera.k})`)
    }
    cameraLayer.element.style.setProperty('--weight', String(weightAt(zoomRatio)))
    cameraLayer.element.style.setProperty('--camera-scale', String(camera.k))
    for (const [name, set] of Object.entries(patternAttributes(camera.k))) cameraLayer.element.toggleAttribute(name, set)
  }

  root.addEventListener('pointermove', event => {
    pointer = { x: event.clientX, y: event.clientY }
    // A pressed button starts a drag; hover waits for it like it waits for any camera motion.
    if (event.buttons === 0) hover(event.target)
  })
  root.addEventListener('pointerleave', () => {
    pointer = undefined
    hover(undefined)
  })

  return {
    svg: root,
    dragging(active) {
      dragCover.hidden = !active
    },
    move(camera, zoomRatio) {
      // Before the unchanged-camera return: a repaint can change the projection without moving the camera.
      grid.follow(camera, painted?.view ?? DEFAULT_PROJECTION)
      return cameraLayer.move({ camera, zoomRatio })
    },
    approach(destination, zoomRatio) {
      cameraLayer.approach({ camera: destination, zoomRatio })
    },
    paint(scene) {
      painted = scene
      const reshaped = draw(scene, cameraLayer.shown?.k ?? 1)
      cameraLayer.invalidate()
      const inputs = highlightInputs(scene)
      const key = JSON.stringify(inputs)
      if (!reshaped && key === highlighted) return false
      highlighted = key
      index(inputs)
      return true
    },
    overlay: layers.overlay,
    lightTaking(id) {
      const next = id === undefined ? undefined : items.get(id) ?? layers.islands.querySelector(`[data-island="${id}"]`) ?? undefined
      if (next === taking) return
      taking?.classList.remove('lit')
      next?.classList.add('lit')
      taking = next
    },
    lift(ids) {
      isLifted = ids.size > 0
      glows.hide(isLifted || cameraLayer.moving)
      for (const [id, node] of items) node.classList.toggle('lifted', ids.has(id))
      for (const { group, source, target } of new Set(routes.values())) group.classList.toggle('lifted', ids.has(source) || ids.has(target))
    },
    changes(comparison) {
      const apply = (node: Element, status: string | undefined) => {
        if (status === undefined || status === 'unchanged') node.removeAttribute('data-change')
        else node.setAttribute('data-change', status)
      }
      for (const [id, node] of items) apply(node, comparison?.components[id]?.status)
      for (const route of new Set(routes.values())) {
        const statuses = new Set(route.ids.map(id => comparison?.relationships[id]).filter(status => status !== undefined && status !== 'unchanged'))
        apply(route.group, statuses.size > 1 ? 'modified' : [...statuses][0])
      }
    },
    select(ids) {
      const directItems = new Set<string>()
      const selectedItems = new Set<string>()
      const selectedRoutes = new Set<string>()
      const contexts = new Set<string>()
      for (const id of ids) {
        const route = routes.get(id)
        if (route !== undefined) {
          selectedRoutes.add(id)
          selectedItems.add(route.source).add(route.target)
        } else {
          directItems.add(id)
          selectedItems.add(id)
          const context = surfaces.get(id)
          if (context !== undefined) contexts.add(context)
        }
      }
      for (const [itemId, node] of items) {
        node.classList.toggle('selected', selectedItems.has(itemId))
        node.classList.toggle('context', contexts.has(itemId))
      }
      for (const node of new Set(routes.values())) {
        node.group.classList.toggle('selected', node.ids.some(id => selectedRoutes.has(id)))
        node.group.classList.toggle('endpoint', directItems.has(node.source) || directItems.has(node.target))
      }
    },
    markNeighbors(selected, neighbors) {
      for (const [itemId, node] of items) {
        node.classList.toggle('component-focus', selected.has(itemId))
        node.classList.toggle('neighbor', neighbors.has(itemId))
      }
      updateGlows()
    },
    mark(ids) {
      for (const [itemId, node] of items) node.classList.toggle('touched', ids.has(itemId))
      for (const route of new Set(routes.values())) {
        route.group.classList.toggle('touched', ids.has(route.source))
      }
    },
    focusOn(focus) {
      draftParts = focus?.draft ? focus.lit : undefined
      drawDraftNames(cameraLayer.drawn?.k ?? 1)
      cameraLayer.element.toggleAttribute('data-focus', focus !== undefined)
      const lit = focus?.lit ?? new Set<string>()
      const parents = focus?.parents ?? new Set<string>()
      for (const [itemId, node] of items) node.classList.toggle('in-focus', lit.has(itemId) || parents.has(itemId))
      for (const zone of zones) zone.group.classList.toggle('in-focus', zone.litBy.some(id => lit.has(id)))
      for (const route of new Set(routes.values())) {
        route.group.classList.toggle('in-focus', lit.has(route.source) && lit.has(route.target))
      }
      updateGlows()
    },
    setLitRoutes(litRouteIds, onPath, focusedRouteId) {
      const tracing = litRouteIds.size > 0
      const litEndpointIds = new Set<string>()
      const focused = focusedRouteId === undefined ? undefined : routes.get(focusedRouteId)
      cameraLayer.element.toggleAttribute('data-tracing', tracing)
      for (const route of new Set(routes.values())) {
        const lit = route.ids.some(id => litRouteIds.has(id))
        route.group.classList.toggle('lit', lit)
        route.group.classList.toggle('focused', lit && focusedRouteId !== undefined && route.ids.includes(focusedRouteId))
        if (lit) litEndpointIds.add(route.source).add(route.target)
      }
      for (const [itemId, node] of items) {
        node.classList.toggle('lit', litEndpointIds.has(itemId))
        node.classList.toggle('focused', litEndpointIds.has(itemId) && (itemId === focused?.source || itemId === focused?.target))
        node.classList.toggle('onpath', tracing && onPath(itemId))
      }
      updateGlows()
    },
    hitId,
    idAt: (x, y) => hitId(document.elementFromPoint(x, y)),
    isSheet(target) {
      return target === root || target === cameraLayer.element
    },
    isProjectEdit(target) {
      return target instanceof Element && target.closest('[data-project-edit]') !== null
    },
    anchorOf(id) {
      const building = painted?.buildings.find(item => item.building.representationId === id)
      if (building) return onSurface(building.floors.at(-1)!.find(face => face.side === 'top')!.points)
      const slab = painted?.slabs.find(item => item.slab.representationId === id)
      if (slab) return onSurface(slab.faces.find(face => face.side === 'top')!.points)
      const island = painted?.islands.find(item => item.island.element?.representationId === id)
      if (island) return onSurface(island.polygon)
      const zone = painted?.zones.find(item => item.zone.groupId === id)
      return zone === undefined ? undefined : onSurface(zone.polygon)
    },
  }
}
