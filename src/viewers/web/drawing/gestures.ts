import { newPart, partWithContents, plannedPart, type Ends } from '../../../drafts/edit.ts'
import { canConnect } from '../../../drafts/names.ts'
import type { Point } from '../../../types.ts'
import { fromPane, type Camera } from '../iso/camera/camera.ts'
import type { MapTool, ToolDrag } from '../iso/camera/pointer.ts'
import { buildingsSvg } from '../iso/painting/buildings.ts'
import { islandsSvg, slabsSvg } from '../iso/painting/ground.ts'
import type { IsoMap } from '../iso/painting/map.ts'
import { node, patch, round, type SvgNode } from '../iso/painting/svg.ts'
import { cellAt, project } from '../iso/projection/project.ts'
import type { LayerPose } from '../iso/view-motion/orbit.ts'
import { presentScene } from '../iso/view-motion/presentation.ts'
import { takeInHand, type Hand, type Landing } from './hand.ts'
import { isUsable } from './pieces.ts'
import type { DrawingSession } from './session.ts'
import { partOf, type Tool } from './tools.ts'

/** The map under the pointer. */
export interface Canvas {
  map: IsoMap
  camera: { readonly current: Camera }
  motion: { readonly pose: LayerPose }
}

export interface GestureActions {
  /** The person chose a tool, or used one, which brings Select back. */
  onTool(tool: Tool): void
  /** The person let go of a part. */
  onPutDown(hand: Hand, landing: Landing): void
  /** The person drew a line from one part to another and let go at `at`, a point of the map pane. */
  onConnect(ends: Ends, at: Point): void
}

/** What the pointer holds: a part on its way to a place, or the loose end of a connection. */
type Held = { hand: Hand } | { source: string; target?: string }

/** Turns what the pointer does over the map into parts put down, parts moved and parts connected. */
export function createGestures(session: DrawingSession, { map, camera, motion }: Canvas, { onTool, onPutDown, onConnect }: GestureActions) {
  let tool: Tool = 'select'
  let held: Held | undefined
  /** Where the pointer is in the map pane, while it is there. */
  let pointer: Point | undefined

  const onMap = (at: Point): Point => fromPane(at, camera.current)
  const cellUnder = (at: Point) => cellAt(onMap(at), motion.pose)

  /** The same set lights the roofs and decides which ends a drag can use. */
  const endpoints = new Set<string>()
  function showEndpoints(source?: string): void {
    for (const roof of map.svg.querySelectorAll<SVGGElement>('.building[data-id]')) {
      const id = roof.dataset.id!
      roof.classList.toggle('endpoint', id !== source && endpoints.has(id))
    }
  }

  function connectMode(active: boolean): void {
    endpoints.clear()
    if (active) {
      for (const part of session.now.world.elements) {
        if (canConnect(part) && isUsable(session.now, part)) endpoints.add(part.id)
      }
    }
    showEndpoints()
  }

  /** The middle of a roof, where a line starts and ends. */
  function middleOf(id: string): Point {
    const { rect, heightUnits } = session.now.sheet.buildings.find(building => building.representationId === id)!
    return project(rect.gx + rect.w / 2, rect.gy + rect.d / 2, heightUnits * (1 - motion.pose.flatten), motion.pose)
  }

  function partSvg({ pieces }: Landing): SvgNode[] {
    const scene = presentScene(pieces, undefined, motion.pose)
    const zoom = camera.current.k
    return [node('g', {}, 'in-hand', [...islandsSvg(scene, zoom), ...slabsSvg(scene, zoom), ...buildingsSvg(scene)])]
  }

  function lineSvg({ source, target }: { source: string; target?: string }, at: Point): SvgNode[] {
    const from = middleOf(source)
    const to = target === undefined ? onMap(at) : middleOf(target)
    return [node('path', { d: `M${round(from.x)} ${round(from.y)}L${round(to.x)} ${round(to.y)}` }, target === undefined ? 'line-in-hand' : 'line-in-hand lands')]
  }

  /** What the pointer holds as the map draws it, and what lights up because it would take it. */
  function heldAt(at: Point): { drawn: SvgNode[]; takes?: string } {
    if (held === undefined) return { drawn: [] }
    if ('source' in held) return { drawn: lineSvg(held, at), takes: held.target }
    const landing = held.hand.over(cellUnder(at))
    return { drawn: partSvg(landing), takes: landing.takes }
  }

  function paint(): void {
    const { drawn, takes } = pointer === undefined ? { drawn: [] } : heldAt(pointer)
    patch(map.overlay, drawn)
    map.lightTaking(takes)
  }

  function letGo(): void {
    held = undefined
    map.lift(new Set())
    paint()
  }

  function choose(next: Tool): void {
    letGo()
    if (tool === 'connect' || next === 'connect') connectMode(next === 'connect')
    tool = next
    const part = partOf(next)
    if (part !== undefined) held = { hand: takeInHand(newPart(session.nextId(), part, null), session.now, session.nextId) }
    document.body.toggleAttribute('data-aiming', tool !== 'select')
    paint()
    onTool(tool)
  }

  /** Does what the pointer was about to do, and brings Select back. */
  function drop(): void {
    const done = held
    const at = pointer
    choose('select')
    if (done === undefined || at === undefined) return
    if ('hand' in done) onPutDown(done.hand, done.hand.over(cellUnder(at)))
    else if (done.target !== undefined) onConnect({ source: done.source, target: done.target }, at)
  }

  /** Whatever a drag holds. Escape empties it, and then the rest of the drag does nothing. */
  const dragged: ToolDrag = {
    move(point, overId) {
      pointer = point
      if (held !== undefined && 'source' in held) {
        const lands = overId !== undefined && overId !== held.source && endpoints.has(overId)
        held = { source: held.source, ...(lands ? { target: overId } : {}) }
      }
      paint()
    },
    drop: () => { if (held !== undefined) drop() },
    cancel() {
      letGo()
      if (tool === 'connect') showEndpoints()
    },
  }

  const mapTool: MapTool = {
    hover(point) {
      pointer = point
      if (held !== undefined) paint()
    },
    leave() {
      pointer = undefined
      if (held !== undefined) paint()
    },
    drag(targetId, start) {
      if (targetId === undefined) return undefined
      const part = plannedPart(session.now.draft, targetId)
      if (tool === 'connect' && endpoints.has(targetId)) {
        held = { source: targetId }
        showEndpoints(targetId)
      } else if (tool === 'select' && part !== undefined) {
        held = { hand: takeInHand(part, session.now, session.nextId, cellUnder(start)) }
        map.lift(new Set(partWithContents(session.now.draft, part.id).map(({ id }) => id)))
      } else return undefined
      return dragged
    },
    tap(point) {
      if (held === undefined) return false
      pointer = point
      drop()
      return true
    },
  }

  return {
    mapTool,
    get tool(): Tool { return tool },
    /** True while there is something to let go of: a chosen tool, or a part on its way. */
    get isBusy(): boolean { return tool !== 'select' || held !== undefined },
    choose,
    /** Paints again what the pointer holds, because the map moved below it. */
    follow: () => { if (held !== undefined) paint() },
  }
}

export const gesturesCss = `
  #map .overlay-surface .world { pointer-events: none; }
  body[data-aiming] #map > .map-surface, body[data-aiming] #map > .map-surface :is([data-id], [data-group]) { cursor: crosshair; }
  /* What hangs at the pointer covers the map below it, so the names of the two never mix. */
  #map .in-hand .slab.planned > .face.top, #map .in-hand .island.planned > .ground { fill: color-mix(in srgb, var(--paper) 88%, transparent); }
  #map .lifted { opacity: .22; }
  #map .lifted .lifted { opacity: 1; }
  #map .building.endpoint:not(.lit) :is(.face.top, .outline) { stroke: var(--highlight); stroke-width: 2px; }
  #map .building.endpoint:not(.lit) :is(.face.top, .hollow) { fill: color-mix(in srgb, var(--highlight) 18%, var(--paper)); }
  #map .line-in-hand { fill: none; stroke: var(--ink); stroke-width: 1.8px; stroke-dasharray: 7 5; }
  #map .line-in-hand.lands { stroke: var(--highlight); }
`
