import type { SheetScene } from '../../../sheet/types.ts'
import type { TerminalViewModel } from '../model.ts'
import { ZOOM_LAYOUTS } from './layout/densities.ts'
import { layoutOf, type MapLayout } from './layout/layout.ts'
import type { Lit } from './lit.ts'
import { routeWires, type Route } from './routes/router.ts'
import { wiresOf } from './routes/wires.ts'
import type { Size } from './bounds.ts'
import type { Zoom } from './zoom.ts'

/** One zoom of the map: where everything stands, and the routes between. */
export class ZoomedMap {
  readonly layout: MapLayout
  private readonly relationships: TerminalViewModel['relationships']
  private allRoutes: readonly Route[] | undefined
  private readonly litRoutes = new Map<string, readonly Route[]>()

  constructor(model: TerminalViewModel, zoom: Zoom, room: Size) {
    this.layout = layoutOf(model, zoom, room)
    this.relationships = model.relationships
  }

  /**
   * The routes to draw. Components has a name for every component and no room for the routes between all of them, so it
   * shows only the lit ones.
   */
  routesFor(lit: Lit | undefined): readonly Route[] {
    if (this.layout.zoom !== 'components') return this.all()
    return lit === undefined ? [] : this.onlyLit(lit)
  }

  /** Every route takes a while to find, so they are kept, and made only when they are first drawn. */
  private all(): readonly Route[] {
    this.allRoutes ??= routeWires(wiresOf(this.relationships, this.layout), this.layout)
    return this.allRoutes
  }

  /** A chosen system, container or group has one line to each name it has to do with. A flow goes from name to name. */
  private onlyLit({ relationshipIds, chosen, isFlow }: Lit): readonly Route[] {
    const place = chosen === undefined || isFlow ? undefined : this.layout.places.get(chosen)
    const key = [place?.key, ...relationshipIds].join()
    const lit = this.relationships.filter(({ id }) => relationshipIds.has(id))
    const routes = this.litRoutes.get(key) ?? routeWires(wiresOf(lit, this.layout, place), this.layout)
    this.litRoutes.set(key, routes)
    return routes
  }
}

const maps = new WeakMap<SheetScene, Map<string, ZoomedMap>>()
/** Enough for every zoom in every room that the panes can leave. Only a terminal that changes its size needs more. */
const MOST_KEPT = 24

/**
 * One zoom of a model, set out in a room for the map. That takes a while, so the maps used last are kept for as long as
 * the model keeps its sheet.
 */
export function mapOf(model: TerminalViewModel, zoom: Zoom, room: Size): ZoomedMap {
  const kept = maps.get(model.sheet) ?? new Map<string, ZoomedMap>()
  maps.set(model.sheet, kept)
  const name = ZOOM_LAYOUTS[zoom].fitsRoom ? `${zoom} ${room.width}x${room.height}` : zoom
  const map = kept.get(name) ?? new ZoomedMap(model, zoom, room)
  // The one used last goes to the end, and the first one goes when there are too many.
  kept.delete(name)
  kept.set(name, map)
  if (kept.size > MOST_KEPT) kept.delete(kept.keys().next().value!)
  return map
}
