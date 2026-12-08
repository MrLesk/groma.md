import { compareSemanticElements } from '../element-order.ts'
import type { AnnotatedElement, AnnotatedGroup, AnnotatedRelationship, ArchitectureGraph } from '../types.ts'
import { composePlacement } from './compose.ts'
import { GAP, ISLAND_GAP, NESTED_CONTENT_PAD } from './forces.ts'
import { MARGIN, PAD, shadeOf, translate, unionRects } from './grid.ts'
import {
  ISLAND_FONT,
  ISLAND_SPACING,
  CONTAINER_FONT,
  GROUP_FONT,
  buildingFont,
  labelBand,
  type FileMeasureRanges,
  fileMeasureRanges,
  footprintOf,
  floorsOf,
  nameCells,
  roofLines,
} from './measure.ts'
import { grow, shelf } from './pack.ts'
import { balance } from './pack-forces.ts'
import type { Partnered, PartnerLink } from './pack.ts'
import { flowRanks } from './rank.ts'
import { mapRelationships } from './route/relationships.ts'
import { connectionCounts, portSideCells, routeReach } from './route/space.ts'
import type {
  Building,
  BuildingFloor,
  CellRect,
  Island,
  IslandKind,
  Shape,
  SheetItem,
  Slab,
  Zone,
} from './types.ts'

const ACTORS_ISLAND = 'island:actors'
const EXTERNAL_ISLAND = 'island:external'
/** A virtual component stands a quarter of one unmeasured building unit above its container. */
const PLATE_HEIGHT_UNITS = 0.25

/** What a zone shows, before packing gives it a key, a parent surface and a rectangle. */
type ZoneContent = Omit<Zone, 'key' | 'parent' | 'rect'>

/** A packed subtree: its size in cells and where each child sits relative to its north corner. */
interface Node {
  key: string
  w: number
  d: number
  connections: number
  children: { node: Node; gx: number; gy: number }[]
  paint:
    | { kind: 'building'; element: AnnotatedElement; heightUnits: number; shape: Shape; floors: BuildingFloor[]; lines: string[] }
    | { kind: 'slab'; element: AnnotatedElement }
    | { kind: 'zone'; zone: ZoneContent }
    | { kind: 'island'; islandKind: IslandKind; name: string; element: AnnotatedElement | null }
}

export interface Placement {
  sheet: CellRect
  islands: Island[]
  zones: Zone[]
  slabs: Slab[]
  buildings: Building[]
}

function item(element: AnnotatedElement): SheetItem {
  return {
    representationId: element.representationId,
    id: element.id,
    title: element.title,
    origin: element.origin,
    ...(element.color === undefined ? {} : { color: element.color }),
    ...(element.icon === undefined ? {} : { icon: element.icon }),
  }
}

function buildingNode(element: AnnotatedElement, ranges: FileMeasureRanges, degree: number): Node {
  const shape: Shape = element.kind === 'actor'
    ? { kind: 'round' }
    : element.external ? { kind: 'pill' } : { kind: 'block' }
  const size = buildingFont(element)
  const lines = shape.kind === 'pill' ? [element.title] : roofLines(element.title, size)
  const base = footprintOf(lines, shape, degree, size, element.icon !== undefined)
  const floors = element.kind === 'component'
    ? floorsOf(element.origin, element.code, ranges, base)
    : []
  const heightUnits = element.origin === 'virtual'
    ? PLATE_HEIGHT_UNITS
    : floors.reduce((total, floor) => total + floor.heightUnits, 0) || 1
  const w = Math.max(base.w, ...floors.map(floor => floor.footprint.w))
  const d = Math.max(base.d, ...floors.map(floor => floor.footprint.d))
  return { key: element.representationId, w, d, connections: degree, children: [], paint: { kind: 'building', element, heightUnits, shape, floors, lines } }
}

/** Reserve a node's connection fan beyond the minimum gap already supplied by packing. */
function routeMargin(node: Node): number {
  return Math.max(0, routeReach(node.connections) - GAP / 2)
}

function subtreeConnections(key: string, children: readonly Node[], relationships: readonly Pick<AnnotatedRelationship, 'source' | 'target'>[]): number {
  const keys = new Set([key])
  const visit = (node: Node): void => {
    keys.add(node.key)
    for (const child of node.children) visit(child.node)
  }
  for (const child of children) visit(child)
  return relationships.filter(relationship => keys.has(relationship.source) || keys.has(relationship.target)).length
}

/** The cells a surface's own name needs in its front band. */
function nameWidth(paint: Node['paint']): number {
  if (paint.kind === 'island') return nameCells(paint.name.toUpperCase(), ISLAND_FONT, ISLAND_SPACING, paint.element?.icon !== undefined)
  if (paint.kind === 'zone') return nameCells(paint.zone.name, GROUP_FONT, 0, paint.zone.icon !== undefined)
  if (paint.kind === 'slab') return nameCells(paint.element.title, CONTAINER_FONT, 0, paint.element.icon !== undefined)
  return 0
}

/** The relationships among siblings, lifted from whatever stands inside them. */
interface Lifted {
  /** Siblings something outside them feeds: an actor, or anything beyond their surface. */
  entries: Set<string>
  /** Directed edges between siblings, in relationship order. */
  edges: Map<string, string[]>
  /** Actual endpoint offsets from the centres of sibling packing envelopes. */
  partners: Map<string, Map<string, PartnerLink[]>>
}

function lifted(siblings: readonly Node[], relationships: readonly Pick<AnnotatedRelationship, 'source' | 'target'>[]): Lifted {
  const holder = new Map<string, { key: string; point: { x: number; y: number } }>()
  const claim = (node: Node, sibling: Node, gx: number, gy: number): void => {
    const shadow = sibling.paint.kind === 'building' ? shadeOf(sibling.paint.heightUnits) / 2 : 0
    holder.set(node.key, {
      key: sibling.key,
      point: { x: gx + (node.w - sibling.w) / 2 + shadow, y: gy + (node.d - sibling.d) / 2 + shadow },
    })
    for (const inner of node.children) claim(inner.node, sibling, gx + inner.gx, gy + inner.gy)
  }
  for (const sibling of siblings) claim(sibling, sibling, 0, 0)
  const result: Lifted = {
    entries: new Set(),
    edges: new Map(),
    partners: new Map(siblings.map(sibling => [sibling.key, new Map()])),
  }
  for (const { source, target } of relationships) {
    const a = holder.get(source)
    const b = holder.get(target)
    if (a === undefined && b !== undefined) result.entries.add(b.key)
    if (a === undefined || b === undefined || a.key === b.key) continue
    result.edges.set(a.key, [...(result.edges.get(a.key) ?? []), b.key])
    const forward = result.partners.get(a.key)!
    const reverse = result.partners.get(b.key)!
    forward.set(b.key, [...(forward.get(b.key) ?? []), { own: a.point, other: b.point }])
    reverse.set(a.key, [...(reverse.get(a.key) ?? []), { own: b.point, other: a.point }])
  }
  return result
}

/**
 * A surface holding its children by growth placement settled by the force
 * balance (the actors and external islands stack theirs in one column), at
 * least as wide as its own name.
 */
function packed(
  key: string,
  children: readonly Node[],
  paint: Node['paint'],
  relationships: readonly Pick<AnnotatedRelationship, 'source' | 'target'>[],
  stack = false,
): Node {
  const { entries, partners } = lifted(children, relationships)
  /**
   * A roof hides the ground to its north and west, so a building claims those
   * cells in the packing and stands that far inside the claim; only its
   * neighbours there move.
   */
  const behind = (child: Node): number => (child.paint.kind === 'building' ? shadeOf(child.paint.heightUnits) : 0)
  const items: Partnered[] = children.map(child => ({
    key: child.key,
    w: child.w + behind(child) + 2 * routeMargin(child),
    d: child.d + behind(child) + 2 * routeMargin(child),
    entry: entries.has(child.key),
    partners: partners.get(child.key)!,
  }))
  const placed = stack ? shelf(items, 1) : balance(items, grow(items))
  /** Systems, slabs and zones share the roomier nested-surface inset; the centred actors and external islands stay compact. */
  const connections = subtreeConnections(key, children, relationships)
  const ownPorts = connectionCounts(relationships).get(key) ?? 0
  const portSide = Math.ceil(portSideCells(ownPorts))
  const minimumPadding = paint.kind === 'island' && paint.islandKind !== 'system' ? PAD : NESTED_CONTENT_PAD
  const padding = Math.max(minimumPadding, routeReach(connections))
  const extra = padding - PAD
  const font = paint.kind === 'island' ? ISLAND_FONT : paint.kind === 'slab' ? CONTAINER_FONT : GROUP_FONT
  return {
    key,
    connections,
    w: Math.max(placed.w + 2 * extra, nameWidth(paint) + 2 * extra, portSide),
    d: Math.max(placed.d + 2 * extra + labelBand(font), portSide),
    children: children.map(child => {
      const at = placed.at.get(child.key)!
      return { node: child, gx: at.gx + behind(child) + routeMargin(child) + extra, gy: at.gy + behind(child) + routeMargin(child) + extra }
    }),
    paint,
  }
}

/**
 * Actors and external islands fit their buildings, centred above the name band, so a
 * lone building does not sit in the corner of a strip cut for the island's
 * name. Centring preserves the complete roof and connection allowance.
 */
function centredIsland(node: Node): Node {
  const content = unionRects(node.children.map(child => ({
    gx: child.gx, gy: child.gy, w: child.node.w, d: child.node.d,
  })))!
  const shadow = Math.max(...node.children.map(child =>
    child.node.paint.kind === 'building' ? shadeOf(child.node.paint.heightUnits) : 0))
  const padding = Math.max(PAD, routeReach(node.connections)) + shadow
  const band = labelBand(ISLAND_FONT)
  const w = Math.max(node.w, content.w + 2 * padding)
  const d = Math.max(node.d, content.d + band + 2 * padding)
  const dx = (w - content.w) / 2 - content.gx
  const dy = (d - band - content.d) / 2 - content.gy
  return {
    ...node,
    w,
    d,
    children: node.children.map(child => ({ ...child, gx: child.gx + dx, gy: child.gy + dy })),
  }
}

/** The group's zone carries its own name and appearance. Its member buildings already carry theirs. */
function groupZone(groups: readonly AnnotatedGroup[], id: string, members: readonly Node[]): ZoneContent {
  const group = groups.find(candidate => candidate.id === id)
  if (group === undefined) throw new Error(`a component names the unknown group "${id}"`)
  return {
    groupId: id,
    name: group.title,
    ...(group.color === undefined ? {} : { color: group.color }),
    ...(group.icon === undefined ? {} : { icon: group.icon }),
    members: members.map(member => member.key),
  }
}

/** A container's components in hierarchy order, with each group's members folded into one zone node where its first member sat. */
function withZones(
  container: AnnotatedElement,
  components: readonly AnnotatedElement[],
  buildings: readonly Node[],
  groups: readonly AnnotatedGroup[],
  relationships: readonly Pick<AnnotatedRelationship, 'source' | 'target'>[],
): Node[] {
  const groupOf = new Map(components.map(component => [component.representationId, component.group]))
  const buckets = new Map<string, { group: string | undefined; nodes: Node[] }>()
  for (const node of buildings) {
    const group = groupOf.get(node.key)
    const key = group === undefined ? node.key : `group:${container.representationId}:${group}`
    const bucket = buckets.get(key) ?? { group, nodes: [] }
    bucket.nodes.push(node)
    buckets.set(key, bucket)
  }
  return [...buckets].map(([key, { group, nodes }]) => {
    if (group === undefined) return nodes[0]!
    const zone = groupZone(groups, group, nodes)
    return packed(key, nodes, { kind: 'zone', zone }, relationships)
  })
}

export function placeWorld(world: ArchitectureGraph): Placement {
  const relationships = mapRelationships(world)
  const degree = connectionCounts(relationships)
  const ranges = fileMeasureRanges(world.elements)
  const childrenOf = (parent: string | null): AnnotatedElement[] => world.elements
    .filter(element => element.parent === parent)
    .sort(compareSemanticElements)

  const building = (element: AnnotatedElement): Node =>
    buildingNode(element, ranges, degree.get(element.representationId) ?? 0)
  const slab = (container: AnnotatedElement): Node => {
    const components = childrenOf(container.representationId).filter(child => child.kind === 'component')
    return packed(
      container.representationId,
      withZones(container, components, components.map(building), world.groups, relationships),
      { kind: 'slab', element: container },
      relationships,
    )
  }
  const systemIsland = (system: AnnotatedElement): Node => {
    const children = childrenOf(system.representationId)
    const containers = children.filter(child => child.kind === 'container')
    const components = children.filter(child => child.kind === 'component')
    const surfaces = containers.map(slab)
    if (components.length > 0) {
      const zone: ZoneContent = {
        name: 'Unidentified container', unidentifiedContainer: true,
        members: components.map(component => component.representationId),
      }
      surfaces.push(packed(`unidentified:${system.representationId}`, components.map(building), { kind: 'zone', zone }, relationships))
    }
    const islandName = system.domainTitle === undefined ? system.title : `${system.domainTitle} / ${system.title}`
    return packed(
      system.representationId,
      surfaces,
      { kind: 'island', islandKind: 'system', name: islandName, element: system },
      relationships,
    )
  }
  const roots = childrenOf(null)
  const actors = roots.filter(element => element.kind === 'actor')
  const systems = roots.filter(element => element.kind === 'system' && !element.external)
  const externals = roots.filter(element => element.kind === 'system' && element.external)

  const islands: Node[] = []
  if (actors.length > 0) {
    islands.push(centredIsland(packed(ACTORS_ISLAND, actors.map(building),
      { kind: 'island', islandKind: 'actors', name: 'Actors', element: null }, relationships, true)))
  }
  const systemIslands = systems.map(systemIsland)
  const externalIslands = externals.length === 0 ? [] : [centredIsland(packed(EXTERNAL_ISLAND, externals.map(building),
    { kind: 'island', islandKind: 'external', name: 'External systems', element: null }, relationships, true))]
  const all = [...islands, ...systemIslands, ...externalIslands]
  const { entries, edges } = lifted(all, relationships)
  const ranks = flowRanks(all.map(island => island.key), entries, edges)
  const rankOf = (island: Node): number => ranks.get(island.key) ?? Number.MAX_SAFE_INTEGER
  const sortedSystems = [...systemIslands].sort((a, b) => {
    const rankDiff = rankOf(a) - rankOf(b)
    if (rankDiff !== 0) return rankDiff
    const domainA = a.paint.kind === 'island' ? (a.paint.element?.domainTitle ?? '') : ''
    const domainB = b.paint.kind === 'island' ? (b.paint.element?.domainTitle ?? '') : ''
    return domainA.localeCompare(domainB)
  })
  const ordered = [...islands, ...sortedSystems, ...externalIslands]
  const isSupergraph = sortedSystems.some(island => island.paint.kind === 'island' && island.paint.element?.projectKey !== undefined)
  const origins = isSupergraph && sortedSystems.length >= 3
    ? placeColumns(islands, sortedSystems, externalIslands, ranks, relationships)
    : placeRow(ordered, relationships)
  return composePlacement(collect(ordered, origins), relationships)
}

const MAX_SYSTEMS_PER_COLUMN = 3

function groupRankedColumns(systems: readonly Node[], ranks: ReadonlyMap<string, number>): Node[][] {
  const byRank = new Map<number, Node[]>()
  for (const island of systems) {
    const rank = ranks.get(island.key) ?? Number.MAX_SAFE_INTEGER
    const list = byRank.get(rank) ?? []
    list.push(island)
    byRank.set(rank, list)
  }
  const columns: Node[][] = []
  for (const group of byRank.values()) {
    for (let start = 0; start < group.length; start += MAX_SYSTEMS_PER_COLUMN) {
      columns.push(group.slice(start, start + MAX_SYSTEMS_PER_COLUMN))
    }
  }
  return columns
}

function columnDepth(column: readonly Node[]): number {
  let depth = 0
  for (const [index, island] of column.entries()) {
    depth += island.d
    const next = column[index + 1]
    if (next !== undefined) {
      depth += Math.max(ISLAND_GAP, routeReach(island.connections) + routeReach(next.connections))
    }
  }
  return depth
}

function alignEdgeIslands(
  islands: readonly Node[],
  origins: CellRect[],
  relationships: readonly Pick<AnnotatedRelationship, 'source' | 'target'>[],
): CellRect[] {
  const rects = new Map<string, CellRect>()
  const islandOf = new Map<string, string>()
  const walk = (node: Node, rect: CellRect, island: string): void => {
    rects.set(node.key, rect)
    islandOf.set(node.key, island)
    for (const child of node.children) {
      walk(child.node, { gx: rect.gx + child.gx, gy: rect.gy + child.gy, w: child.node.w, d: child.node.d }, island)
    }
  }
  islands.forEach((island, index) => { walk(island, origins[index]!, island.key) })
  const centre = (id: string): number => rects.get(id)!.gy + rects.get(id)!.d / 2
  islands.forEach((island, index) => {
    if (island.paint.kind !== 'island' || island.paint.islandKind === 'system') return
    let shift = 0
    let count = 0
    for (const { source, target } of relationships) {
      const inside = islandOf.get(source) === island.key
      if (inside === (islandOf.get(target) === island.key)) continue
      shift += inside ? centre(target) - centre(source) : centre(source) - centre(target)
      count += 1
    }
    if (count > 0) origins[index] = translate(origins[index]!, 0, Math.round(shift / count))
  })
  const union = unionRects(origins)
  return union ? origins.map(origin => translate(origin, MARGIN - union.gx, MARGIN - union.gy)) : origins
}

function placeColumns(
  actorIslands: readonly Node[],
  systemIslands: readonly Node[],
  externalIslands: readonly Node[],
  ranks: ReadonlyMap<string, number>,
  relationships: readonly Pick<AnnotatedRelationship, 'source' | 'target'>[],
): CellRect[] {
  const columns: Node[][] = [
    ...(actorIslands.length === 0 ? [] : [actorIslands.slice()]),
    ...groupRankedColumns(systemIslands, ranks),
    ...(externalIslands.length === 0 ? [] : [externalIslands.slice()]),
  ]
  const deepest = Math.max(0, ...columns.map(columnDepth))
  const origins: CellRect[] = []
  let gx = 0
  for (const [colIndex, column] of columns.entries()) {
    const colWidth = Math.max(0, ...column.map(island => island.w))
    const colReach = Math.max(0, ...column.map(island => routeReach(island.connections)))
    const nextReach = Math.max(0, ...(columns[colIndex + 1] ?? []).map(island => routeReach(island.connections)))
    let gy = Math.round((deepest - columnDepth(column)) / 2)
    for (const [rowIndex, island] of column.entries()) {
      origins.push({ gx: gx + Math.round((colWidth - island.w) / 2), gy, w: island.w, d: island.d })
      const next = column[rowIndex + 1]
      gy += island.d + (next === undefined ? 0 : Math.max(ISLAND_GAP, routeReach(island.connections) + routeReach(next.connections)))
    }
    gx += colWidth + Math.max(ISLAND_GAP, colReach + nextReach)
  }
  return alignEdgeIslands([...actorIslands, ...systemIslands, ...externalIslands], origins, relationships)
}

/**
 * Islands in one row along +gx in the order given (actors, systems by the
 * flow among them, externals), their centres on one gy line, ISLAND_GAP
 * cells apart; then the actors and external islands slide along gy so the
 * centre of their buildings faces the centre of what those buildings talk to.
 */
function placeRow(islands: readonly Node[], relationships: readonly Pick<AnnotatedRelationship, 'source' | 'target'>[]): CellRect[] {
  const deepest = Math.max(0, ...islands.map(island => island.d))
  const origins: CellRect[] = []
  let gx = 0
  for (const [index, island] of islands.entries()) {
    origins.push({ gx, gy: Math.round((deepest - island.d) / 2), w: island.w, d: island.d })
    const next = islands[index + 1]
    gx += island.w + Math.max(ISLAND_GAP, routeReach(island.connections) + routeReach(next?.connections ?? 0))
  }
  return alignEdgeIslands(islands, origins, relationships)
}

function collect(islands: readonly Node[], origins: readonly CellRect[]): Placement {
  const placement: Placement = {
    sheet: { gx: 0, gy: 0, w: 0, d: 0 },
    islands: [],
    zones: [],
    slabs: [],
    buildings: [],
  }
  const visit = (node: Node, rect: CellRect, surface: string, islandKey: string): void => {
    const paint = node.paint
    if (paint.kind === 'island') {
      placement.islands.push({
        key: node.key,
        kind: paint.islandKind,
        name: paint.name,
        element: paint.element === null ? null : item(paint.element),
        rect,
      })
    } else if (paint.kind === 'slab') {
      placement.slabs.push({ ...item(paint.element), island: islandKey, rect })
    } else if (paint.kind === 'zone') {
      placement.zones.push({ ...paint.zone, key: node.key, parent: surface, rect })
    } else {
      placement.buildings.push({
        ...item(paint.element),
        kind: paint.element.kind,
        external: paint.element.external,
        surface,
        rect,
        heightUnits: paint.heightUnits,
        shape: paint.shape,
        floors: paint.floors,
        lines: paint.lines,
      })
    }
    const childSurface = paint.kind === 'zone' ? surface : node.key
    for (const child of node.children) {
      visit(
        child.node,
        { gx: rect.gx + child.gx, gy: rect.gy + child.gy, w: child.node.w, d: child.node.d },
        childSurface,
        paint.kind === 'island' ? node.key : islandKey,
      )
    }
  }
  islands.forEach((island, index) => {
    visit(island, origins[index]!, island.key, island.key)
  })
  const union = unionRects(origins)
  placement.sheet = union
    ? { gx: 0, gy: 0, w: union.gx + union.w + MARGIN, d: union.gy + union.d + MARGIN }
    : { gx: 0, gy: 0, w: 2 * MARGIN, d: 2 * MARGIN }
  return placement
}
