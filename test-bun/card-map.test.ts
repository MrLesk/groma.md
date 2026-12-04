import { expect, test } from 'bun:test'
import { createTestRenderer } from '@opentui/core/testing'

import { placeDepth } from '../scripts/card-map/place/depth.ts'
import { routeDepth } from '../scripts/card-map/route/route.ts'
import { mountCardMapViewer } from '../scripts/card-map/show/viewer.ts'
import type { Card, CardMapDepth, Port } from '../scripts/card-map/types.ts'
import type { Bounds, Point } from '../src/types.ts'
import { largeWorldFixtureRoot, relationshipPairsFixtureRoot, terminalModel, viewerFixtureRoot } from './helpers.ts'

const covers = (bounds: Bounds, cell: Point): boolean =>
  cell.x >= bounds.x && cell.x < bounds.x + bounds.width && cell.y >= bounds.y && cell.y < bounds.y + bounds.height

/** True when both cells of a wire step lie on the same line of a frame, so the step runs along that line. */
function runsAlongFrame(frame: Bounds, from: Point, to: Point): boolean {
  if (!covers(frame, from) || !covers(frame, to)) return false
  const rows = [frame.y, frame.y + frame.height - 1]
  const columns = [frame.x, frame.x + frame.width - 1]
  return (from.y === to.y && rows.includes(from.y)) || (from.x === to.x && columns.includes(from.x))
}

const outside = (port: Port): Point => ({ x: port.x + port.outward, y: port.y })

/** The first and last rows of a card that hold a port. */
function portRows(card: Card): { first: number; last: number } {
  const rows = Math.max(card.ports.left.length, card.ports.right.length)
  return { first: card.bounds.y + card.rows.ports, last: card.bounds.y + card.rows.ports + rows - 1 }
}

function expectWiresOnFreeGround(depth: CardMapDepth): void {
  const routes = routeDepth(depth)
  for (const wire of depth.wires) {
    const path = routes.get(wire)?.path
    expect(path, `${wire.from} to ${wire.to} is routed`).toBeDefined()
    if (path === undefined) continue
    expect(path[0]).toEqual(outside(wire.fromPort))
    expect(path.at(-1)).toEqual(outside(wire.toPort))
    path.forEach((cell, step) => {
      const card = depth.cards.find(candidate => covers(candidate.bounds, cell))
      expect(card?.key, `a wire cell at ${cell.x},${cell.y} lies on a card`).toBeUndefined()
      const before = path[step - 1]
      if (before === undefined) return
      expect(Math.abs(cell.x - before.x) + Math.abs(cell.y - before.y)).toBe(1)
      const followed = depth.surfaces.find(surface => runsAlongFrame(surface.bounds, before, cell))
      expect(followed?.title, `a wire runs along a frame line at ${cell.x},${cell.y}`).toBeUndefined()
    })
  }
}

test.concurrent('every wire runs from port to port on free ground, never on a card or along a frame line', async () => {
  const source = await terminalModel(largeWorldFixtureRoot)
  const firstContainer = source.sheet.slabs[0]!.representationId

  expectWiresOnFreeGround(placeDepth(source))
  expectWiresOnFreeGround(placeDepth(source, firstContainer))
})

test.concurrent('relationships between two containers that are not open draw as one wire between their cards', async () => {
  const source = await terminalModel(relationshipPairsFixtureRoot)
  const depth = placeDepth(source)
  const containers = depth.cards.filter(card => card.kind === 'container').map(card => card.key)

  // Components of the two containers call each other in both directions; at the root only the containers are drawn.
  expect(depth.wires).toHaveLength(1)
  const wire = depth.wires[0]!
  const joined = [wire.from, wire.to]
  expect(joined.sort()).toEqual(containers.sort())
  expect(wire.text).toEndWith(` +${source.relationships.length - 1}`)
  for (const [key, port] of [[wire.from, wire.fromPort], [wire.to, wire.toPort]] as const) {
    const card = depth.cards.find(candidate => candidate.key === key)!
    const rows = portRows(card)
    expect(port).toMatchObject({ outgoing: true, incoming: true })
    expect([card.bounds.x, card.bounds.x + card.bounds.width - 1]).toContain(port.x)
    expect(port.y).toBeWithin(rows.first, rows.last + 1)
  }
})

test.concurrent('Enter opens the selected container and Backspace returns to the root with it selected', async () => {
  const source = await terminalModel(viewerFixtureRoot)
  const container = placeDepth(source).cards.find(card => card.kind === 'container')!
  const setup = await createTestRenderer({ width: 200, height: 40 })
  const statusRow = async (): Promise<string> => {
    await setup.renderOnce()
    const rows = setup.captureCharFrame().trimEnd().split('\n')
    return rows[rows.length - 1]!
  }
  try {
    mountCardMapViewer(setup.renderer, source, 'dark')
    // The first frame gives the viewer its window size; the root fits the window, so cells are screen cells.
    await setup.renderOnce()
    await setup.mockMouse.click(container.bounds.x + 1, container.bounds.y + 1)

    setup.mockInput.pressEnter()
    expect(await statusRow()).toStartWith(` ${container.key} `)

    setup.mockInput.pressBackspace()
    const atRoot = await statusRow()
    expect(atRoot).toStartWith(' root ')
    expect(atRoot).toContain(container.title)
  } finally {
    await setup.dispose()
  }
})
