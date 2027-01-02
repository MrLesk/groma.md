import { expect, test } from 'bun:test'
import { EMPTY_WORK_SOURCE } from '@groma/work-source'
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import type { AnnotatedRelationship } from '../src/types.ts'
import { createWebMapSession } from '../src/viewers/web/map-session.ts'
import { relationRowInput } from '../src/viewers/web/authoring.ts'
import { mountProjects } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/flows')
const steps = (...rows: string[]) => ['| From | To | Action |', '| --- | --- | --- |', ...rows].join('\n')

type WebMap = Awaited<ReturnType<typeof createWebMapSession>>

/** A commerce superproject that mounts front, a copy of the flows fixture, and a root that mounts commerce. */
async function withCommerce(run: (root: string, commerce: string, front: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-web-routes-'))
  try {
    const commerce = path.join(root, 'commerce')
    const front = path.join(commerce, 'front')
    await cp(fixture, front, { recursive: true })
    await mountProjects(commerce, ['./front'])
    await mountProjects(root, ['./commerce'])
    await run(root, commerce, front)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

/** Orders and billing, each mounted at the root, with billing's card gateway replaced by orders' payment gateway. */
async function withLandscape(run: (root: string, billing: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-web-landscape-'))
  try {
    const billing = path.join(root, 'billing')
    const orders = path.join(root, 'orders')
    await cp(fixture, billing, { recursive: true })
    await cp(fixture, orders, { recursive: true })
    await mountProjects(root, ['./billing', './orders'])
    await writes.add(orders, { thing: 'external', name: 'Payment gateway', overview: 'Takes payment.' })
    await writes.add(billing, { thing: 'external', name: 'Card gateway', overview: 'Takes cards.' })
    await writes.setSystemMapping(root, { externalId: 'card-gateway', targetId: 'orders::payment-gateway' })
    await run(root, billing)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

/** The combined map's relationship between two shown IDs, as the web map's world payload gives it. */
async function shownRelationship(map: WebMap, source: string, target: string): Promise<AnnotatedRelationship> {
  const world = (await (await map.fetch(new Request('http://localhost/world.json'))).json()).world
  const found = world.relationships.find((rel: AnnotatedRelationship) => rel.source === source && rel.target === target)
  if (found === undefined) throw new Error(`no relationship ${source} -> ${target}`)
  return found
}

function post(map: WebMap, route: string, body: object): Promise<Response> {
  return map.fetch(new Request(`http://localhost${route}`, { method: 'POST', body: JSON.stringify(body) }))
}

test.concurrent('removing a project relationship from the combined map is refused when a parent flow uses it', async () => {
  await withCommerce(async (root, commerce, front) => {
    await writes.add(front, { thing: 'component', name: 'Approval', parent: 'api', overview: 'Approves.' })
    await writes.add(front, { thing: 'relation', name: 'src/entry.ts', relation: 'approval', description: 'Requests approval', technology: 'HTTPS' })
    await writes.add(commerce, {
      thing: 'flow', name: 'Approval path', overview: 'Demo.',
      steps: steps('| [Entry](front::entry) | [Approval](front::approval) | Requests |'),
    })
    const map = await createWebMapSession(root, { scan: false, workSource: EMPTY_WORK_SOURCE })
    try {
      const row = (await shownRelationship(map, 'front::entry', 'front::approval')).connections![0]!
      expect(row.storedIn).toEqual({ project: 'front' })
      const response = await post(map, '/remove', relationRowInput(row))
      expect(response.status).toBe(400)
      expect(await response.text()).toContain('used by flows commerce::approval-path')
    } finally {
      await map.close()
    }
    expect((await loadAnnotatedArchitecture(commerce)).flows.some(flow => flow.id === 'approval-path')).toBe(true)
  })
})

test.concurrent('a row that a project and the superproject both author is edited in the project the map shows', async () => {
  await withLandscape(async (root, billing) => {
    await writes.add(billing, { thing: 'relation', name: 'src/worker.ts', relation: 'card-gateway', description: 'Refunds a card', technology: 'HTTPS' })
    await writes.add(root, { thing: 'relation', name: 'billing/src/worker.ts', relation: 'billing::card-gateway', description: 'Refunds a card', technology: 'HTTPS' })
    const rootRows = await readFile(path.join(root, 'groma/relationships.md'), 'utf8')
    const map = await createWebMapSession(root, { scan: false, workSource: EMPTY_WORK_SOURCE })
    try {
      const row = (await shownRelationship(map, 'billing::worker', 'orders::payment-gateway')).connections![0]!
      expect(row.storedIn).toEqual({ project: 'billing' })
      expect(row.target).toBe('billing::card-gateway')
      const response = await post(map, '/edit', { ...relationRowInput(row), description: 'Billing wording', technology: 'HTTPS' })
      expect(response.status).toBe(200)
    } finally {
      await map.close()
    }
    expect((await loadAnnotatedArchitecture(billing)).relationships.some(rel => rel.description === 'Billing wording')).toBe(true)
    expect(await readFile(path.join(root, 'groma/relationships.md'), 'utf8')).toBe(rootRows)
  })
})

test.concurrent('a row only the superproject stores is edited in its relationships.md and leaves the project alone', async () => {
  await withLandscape(async (root, billing) => {
    await writes.add(root, { thing: 'relation', name: 'billing/src/worker.ts', relation: 'billing::card-gateway', description: 'Root-owned wording', technology: 'HTTPS' })
    const billingRows = (await loadAnnotatedArchitecture(billing)).relationships.map(rel => rel.description)
    const map = await createWebMapSession(root, { scan: false, workSource: EMPTY_WORK_SOURCE })
    try {
      const row = (await shownRelationship(map, 'billing::worker', 'orders::payment-gateway')).connections![0]!
      expect(row.storedIn).toEqual({ superproject: 'root' })
      const response = await post(map, '/edit', { ...relationRowInput(row), description: 'Root edited wording', technology: 'HTTPS' })
      expect(response.status).toBe(200)
    } finally {
      await map.close()
    }
    expect(await readFile(path.join(root, 'groma/relationships.md'), 'utf8')).toContain('Root edited wording')
    expect((await loadAnnotatedArchitecture(billing)).relationships.map(rel => rel.description)).toEqual(billingRows)
  })
})

test.concurrent('a wording-only edit of a project relationship keeps a parent flow that starts at a shared actor', async () => {
  await withCommerce(async (root, commerce) => {
    await writes.add(commerce, {
      thing: 'flow', name: 'Start processing', overview: 'Demo.',
      steps: steps('| [Requester](requester) | [Entry](front::entry) | Starts |'),
    })
    await writes.edit(root, { id: 'requester', relation: 'entry', storedIn: { project: 'front' }, description: 'Updated wording' })
    const combined = await loadAnnotatedArchitecture(root)
    expect(combined.relationships.find(rel => rel.source === 'requester' && rel.target === 'front::entry')?.description)
      .toBe('Updated wording')
  })
})
