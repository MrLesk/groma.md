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
   * The routes to draw. Components shows only the lit ones once something is lit, each from name to name: between
   * whole lists nobody could tell which names they mean.
   */
  routesFor(lit: Lit | undefined): readonly Route[] {
    return this.layout.zoom === 'components' && lit !== undefined ? this.betweenNames(lit.relationshipIds) : this.betweenBoxes()
  }

  /** Every route takes a while to find, so they are kept, and made only when they are first drawn. */
  private betweenBoxes(): readonly Route[] {
    this.allRoutes ??= routeWires(wiresOf(this.relationships, this.layout, false), this.layout)
    return this.allRoutes
  }

  private betweenNames(ids: ReadonlySet<string>): readonly Route[] {
    const key = [...ids].join()
    const lit = this.relationships.filter(({ id }) => ids.has(id))
    const routes = this.litRoutes.get(key) ?? routeWires(wiresOf(lit, this.layout, true), this.layout)
    this.litRoutes.set(key, routes)
    return routes
  }
}

const maps = new WeakMap<SheetScene, Map<Zoom, { room: Size; map: ZoomedMap }>>()

/**
 * One zoom of a model, set out in the room for the map. That takes a while, so the last one of every zoom is kept for
 * as long as the model keeps its sheet.
 */
export function mapOf(model: TerminalViewModel, zoom: Zoom, room: Size): ZoomedMap {
  const kept = maps.get(model.sheet) ?? new Map<Zoom, { room: Size; map: ZoomedMap }>()
  maps.set(model.sheet, kept)
  const known = kept.get(zoom)
  const stillFits = known !== undefined
    && (!ZOOM_LAYOUTS[zoom].fitsRoom || (known.room.width === room.width && known.room.height === room.height))
  if (stillFits) return known.map
  const map = new ZoomedMap(model, zoom, room)
  kept.set(zoom, { room, map })
  return map
}
