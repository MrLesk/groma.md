import { expect, test } from 'bun:test'
import path from 'node:path'

import { loadAnnotatedArchitecture } from '../src/core.ts'
import { contains, overlaps } from '../src/sheet/grid.ts'
import { sheetScene } from '../src/sheet/scene.ts'
import { islandsSvg } from '../src/viewers/web/iso/painting/ground.ts'
import { projectScene } from '../src/viewers/web/iso/projection/project.ts'
import { markup } from '../src/viewers/web/iso/painting/svg.ts'
import { inspectSelection } from '../src/viewers/web/organisms/details.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { shownMap } from '../src/viewers/tui/navigation-map.ts'
import { SCREEN } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/unidentified-container')

test.concurrent('unknown placement is visible beside a real container without changing stored architecture', async () => {
  const world = await loadAnnotatedArchitecture(fixture)
  const before = JSON.stringify(world)
  const scene = sheetScene(world)
  const group = scene.zones.find(zone => zone.unidentifiedContainer)!
  const system = scene.islands.find(island => island.key === group.parent)!
  const container = scene.slabs[0]!
  expect(scene.zones.filter(zone => zone.unidentifiedContainer)).toHaveLength(1)
  expect(world.elements.filter(element => element.kind === 'container').map(element => element.id)).toEqual(['browser'])
  expect(new Set(scene.buildings.map(building => building.id))).toEqual(new Set(['view', 'reader', 'formatter']))
  expect(group.members).toHaveLength(2)
  expect(contains(system.rect, group.rect)).toBe(true)
  expect(overlaps(container.rect, group.rect)).toBe(false)
  for (const member of group.members) {
    const building = scene.buildings.find(item => item.representationId === member)!
    expect(contains(group.rect, building.rect)).toBe(true)
    expect(world.elements.find(element => element.representationId === member)?.parent).toBe(system.key)
  }
  expect(JSON.stringify(world)).toBe(before)
})

test.concurrent('the group is selectable and explains missing placement with links to its components', async () => {
  const world = await loadAnnotatedArchitecture(fixture)
  const scene = sheetScene(world)
  const group = scene.zones.find(zone => zone.unidentifiedContainer)!
  expect(markup(islandsSvg(projectScene(scene)))).toContain(`data-id="${group.key}"`)
  const inspected = inspectSelection(group.key, world, scene.zones)!
  expect(inspected.overview).toContain('could not determine')
  expect(new Set(inspected.children.map(child => child.id))).toEqual(new Set(group.members))
  expect(inspected.removable).toBe(false)
  expect(inspected.movable).toBe(false)
})

test.concurrent('the terminal map keeps the unplaced components together, and further out their system stands for them', async () => {
  const world = await loadAnnotatedArchitecture(fixture)
  const model: TerminalViewModel = { ...world, sheet: sheetScene(world) }
  const start: ViewerState = { ...initialState(model, SCREEN), zoom: 'components', currentId: 'reader' }
  const { places } = shownMap(model, start).layout
  const system = world.elements.find(element => element.id === 'reader')!.parent!
  expect(places.get('reader')!.parent).toBe(places.get('formatter')!.parent)
  expect(places.get('reader')!.parent).not.toBe(places.get('view')!.parent)
  const out = reduceViewer(model, start, 'out')
  expect([out.zoom, out.currentId]).toEqual(['containers', system])
  expect(reduceViewer(model, out, 'closer').currentId).toBe('reader')
})
