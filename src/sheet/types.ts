import type { ColorName } from '../colors.ts'
import type { DraftMark } from '../drafts/marks.ts'
import type { IconName } from '../icons.ts'
import type { AnnotatedRelationship, C4Kind, Origin } from '../types.ts'

/** A rectangle in map cells: `gx`, `gy` is the north corner, `w` runs along gx, `d` along gy. */
export interface CellRect {
  gx: number
  gy: number
  w: number
  d: number
}

/** What every drawn element carries, so a painter never looks the world up. */
export interface SheetItem {
  representationId: string
  id: string
  title: string
  origin: Origin
  /** The element's authored color name, which each viewer theme resolves. */
  color?: ColorName
  /** The element's authored icon name; its name makes room for the icon's slot. */
  icon?: IconName
}

/** What the drafts say about a surface or a building. Nothing for most of what exists. */
export interface Drafted {
  draftMark?: DraftMark
}

export type IslandKind = 'actors' | 'external' | 'system'

/** A flat island on the sheet. Actors and external systems share one island each; every internal system has its own. */
export interface Island extends Drafted {
  key: string
  kind: IslandKind
  name: string
  /** The system element, for system islands only. */
  element: SheetItem | null
  /** Packed envelope including the external label band along +gy. */
  rect: CellRect
}

/** A narrative group drawn as a flat zone around its members, on an island or on a slab deck. */
export interface Zone extends Drafted {
  key: string
  name: string
  /** The id of the stored group this zone draws, when it draws one. */
  groupId?: string
  /** The group's authored color name. It paints the zone's ground and outline, never the members. */
  color?: ColorName
  /** The group's authored icon name; the zone's name makes room for the icon's slot. */
  icon?: IconName
  /** Derived display group for components whose system is known but container is not. */
  unidentifiedContainer?: true
  /** Island key or slab representation id the zone lies on. */
  parent: string
  members: string[]
  /** Packed envelope including the external label band along +gy. */
  rect: CellRect
}

/** A container: a slab level with its system island. */
export interface Slab extends SheetItem, Drafted {
  island: string
  /** Packed envelope including the external label band along +gy. */
  rect: CellRect
}

/** A component's block; an actor's round building; an external system's pill. */
export type Shape =
  { kind: 'block' | 'round' | 'pill' }

/** Source files combined into one visible floor of a component building. */
export interface BuildingFloor {
  files: string[]
  /** Facade pattern chosen from the largest member; grouped files may have other types. */
  facadeFileType: string
  heightUnits: number
  footprint: { w: number; d: number }
}

/** A component, actor or external system standing on a slab or island. */
export interface Building extends SheetItem, Drafted {
  kind: C4Kind
  external: boolean
  /** Slab representation id or island key the building stands on. */
  surface: string
  /** Complete tower envelope reserved by packing. */
  rect: CellRect
  heightUnits: number
  shape: Shape
  floors: BuildingFloor[]
  /** The title as laid on the roof, one or two lines. */
  lines: string[]
}

/** A point on the shared ground plane. */
export interface RoutePoint {
  gx: number
  gy: number
}

/** A visible connection routed as an orthogonal ground path. */
export type Route = Pick<AnnotatedRelationship, 'id' | 'source' | 'target' | 'description' | 'origin'> & {
  /** Semantic relationships bundled into this visible route; omitted for a single relationship. */
  relationshipIds?: string[]
  points: RoutePoint[]
}

/** Where everything stands on the shared sheet. The terminal map takes this alone and finds its own routes. */
export interface Placement {
  /** The map domain in cells; islands sit at least MARGIN cells inside it. */
  sheet: CellRect
  islands: Island[]
  zones: Zone[]
  slabs: Slab[]
  buildings: Building[]
}

/** The shared sheet with the routes that the web map draws. */
export interface SheetScene extends Placement {
  routes: Route[]
}
