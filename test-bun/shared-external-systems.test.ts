import { expect, test } from 'bun:test'
import { EMPTY_WORK_SOURCE } from '@groma/work-source'
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import { createWebMapSession } from '../src/viewers/web/map-session.ts'
import type { WebPayload } from '../src/viewers/web/payload.ts'
import { mountProjects } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/flows')
const steps = (...rows: string[]) => ['| From | To | Action |', '| --- | --- | --- |', ...rows].join('\n')

/**
 * A superproject that mounts orders and billing, each a copy of the flows fixture with its own local IDs. Orders
 * declares its gateway as `payment-gateway`. Billing names its gateway `card-gateway` and points it at orders' gateway.
 */
async function withLandscape(run: (landscape: string, billing: string) => Promise<void>): Promise<void> {
  const landscape = await mkdtemp(path.join(tmpdir(), 'groma-shared-external-'))
  try {
    const orders = path.join(landscape, 'orders')
    const billing = path.join(landscape, 'billing')
    await cp(fixture, orders, { recursive: true })
    await cp(fixture, billing, { recursive: true })
    await mountProjects(landscape, ['./orders', './billing'])
    await writes.add(orders, { thing: 'external', name: 'Payment gateway', overview: 'Takes card payments.' })
    await writes.add(orders, { thing: 'relation', name: 'src/entry.ts', relation: 'payment-gateway', description: 'Charges a card', technology: 'HTTPS' })
    await writes.add(billing, { thing: 'external', name: 'Card gateway', project: '../orders#payment-gateway', overview: 'Refunds cards.' })
    await writes.add(billing, { thing: 'relation', name: 'src/worker.ts', relation: 'card-gateway', description: 'Refunds a payment', technology: 'HTTPS' })
    await run(landscape, billing)
  } finally {
    await rm(landscape, { recursive: true, force: true })
  }
}

test.concurrent('a reference to an external system in another project shows one gateway with both projects\' relationships and flow steps', async () => {
  await withLandscape(async (landscape, billing) => {
    await writes.add(billing, {
      thing: 'flow', name: 'Refund a payment', overview: 'The worker refunds through the gateway.',
      steps: steps('| [Worker](worker) | [Card gateway](card-gateway) | Refunds |'),
    })

    const combined = await loadAnnotatedArchitecture(landscape)
    expect(combined.elements.some(element => element.id === 'orders::payment-gateway')).toBe(true)
    expect(combined.elements.some(element => element.id === 'billing::card-gateway')).toBe(false)
    const refund = combined.relationships.find(rel => rel.source === 'billing::worker' && rel.target === 'orders::payment-gateway')
    expect(refund?.description).toBe('Refunds a payment')
    expect(combined.relationships.find(rel => rel.source === 'orders::entry' && rel.target === 'orders::payment-gateway')?.description)
      .toBe('Charges a card')
    const flow = combined.flows.find(item => item.id === 'billing::refund-a-payment')
    expect(flow?.steps.map(step => [step.source, step.target])).toEqual([['billing::worker', 'orders::payment-gateway']])
    expect(flow?.steps[0]?.relationshipId).toBe(refund?.id)

    // The project's own map keeps its gateway and the relationship that ends on it.
    const own = await loadAnnotatedArchitecture(billing)
    expect(own.elements.find(element => element.id === 'card-gateway')?.external).toBe(true)
    const ownRefund = own.relationships.find(rel => rel.source === 'worker' && rel.target === 'card-gateway')
    expect(own.flows.find(item => item.id === 'refund-a-payment')?.steps[0]?.relationshipId).toBe(ownRefund?.id)
  })
})

test.concurrent('a superproject row and flow that name the replaced system load strictly and accept a wording edit', async () => {
  await withLandscape(async (landscape) => {
    await writes.add(landscape, { thing: 'relation', name: 'billing/src/worker.ts', relation: 'billing::card-gateway', description: 'Settles refunds', technology: 'HTTPS' })
    await writes.add(landscape, {
      thing: 'flow', name: 'Settle refunds', overview: 'Settles one refund.',
      steps: steps('| [Worker](billing::worker) | [Gateway](billing::card-gateway) | Settles |'),
    })

    const combined = await loadAnnotatedArchitecture(landscape)
    const settle = combined.flows.find(item => item.id === 'settle-refunds')
    expect(settle?.steps.map(step => [step.source, step.target])).toEqual([['billing::worker', 'orders::payment-gateway']])
    expect(settle?.steps[0]?.relationshipId).toBe(combined.relationships.find(rel => rel.source === 'billing::worker' && rel.target === 'orders::payment-gateway')?.id)

    await writes.edit(landscape, { id: 'billing/src/worker.ts', relation: 'billing::card-gateway', description: 'Settles refunds daily' })
    expect(await readFile(path.join(landscape, 'groma/relationships.md'), 'utf8')).toContain('Settles refunds daily')
  })
})

test.concurrent('a web edit of a shared relationship writes the project that stores it, not the superproject', async () => {
  await withLandscape(async (landscape, billing) => {
    const map = await createWebMapSession(landscape, { scan: false, workSource: EMPTY_WORK_SOURCE })
    try {
      const world = await (await map.fetch(new Request('http://localhost/world.json'))).json() as WebPayload
      const shared = world.world.relationships.find(rel => rel.source === 'billing::worker' && rel.target === 'orders::payment-gateway')
      const connection = shared?.connections?.[0]
      expect(connection?.target).toBe('billing::card-gateway')

      const edited = await map.fetch(new Request('http://localhost/edit', {
        method: 'POST',
        body: JSON.stringify({ id: connection?.source, relation: connection?.target, description: 'Refunds a payment in EUR' }),
      }))
      expect(edited.status, await edited.clone().text()).toBe(200)
      expect(await readFile(path.join(billing, 'groma/systems/service/containers/api/components/worker.md'), 'utf8')).toContain('Refunds a payment in EUR')
      expect(await readFile(path.join(landscape, 'groma/relationships.md'), 'utf8').catch(() => '')).not.toContain('EUR')
    } finally {
      await map.close()
    }
  })
})

test.concurrent('a project edit from the combined map is checked against the flow over the shared relationship', async () => {
  await withLandscape(async (landscape, billing) => {
    await writes.add(billing, { thing: 'external', name: 'Bank', project: '../orders#payment-gateway', overview: 'Settles transfers.' })
    await writes.add(billing, { thing: 'relation', name: 'src/worker.ts', relation: 'bank', description: 'Settles transfers', technology: 'HTTPS' })
    await writes.add(landscape, {
      thing: 'flow', name: 'Settle refunds', overview: 'Settles one refund.',
      steps: steps('| [Worker](billing::worker) | [Gateway](orders::payment-gateway) | Settles |'),
    })

    // The bank row still supplies the flow's step, so the card row may move to another element.
    await writes.edit(landscape, { id: 'src/worker.ts', relation: 'card-gateway', relationProject: 'billing', newTarget: 'requester' })
    const workerDocument = path.join(billing, 'groma/systems/service/containers/api/components/worker.md')
    const before = await readFile(workerDocument, 'utf8')
    await expect(writes.edit(landscape, { id: 'src/worker.ts', relation: 'bank', relationProject: 'billing', newTarget: 'journal' }))
      .rejects.toThrow('cannot change relationship: used by flows settle-refunds')
    expect(await readFile(workerDocument, 'utf8')).toBe(before)
  })
})

test.concurrent('both boxes stay when the referenced external system has its own groma.project', async () => {
  await withLandscape(async (landscape) => {
    await writes.edit(path.join(landscape, 'orders'), { id: 'payment-gateway', project: '../billing#card-gateway' })
    const combined = await loadAnnotatedArchitecture(landscape)
    expect(combined.elements.some(element => element.id === 'orders::payment-gateway')).toBe(true)
    expect(combined.elements.some(element => element.id === 'billing::card-gateway')).toBe(true)
    expect(combined.relationships.some(rel => rel.source === 'billing::worker' && rel.target === 'billing::card-gateway')).toBe(true)
  })
})

test.concurrent('a superproject relationship and flow between the two systems being joined leave no self-link', async () => {
  await withLandscape(async (landscape) => {
    await writes.add(landscape, { thing: 'relation', name: 'billing::card-gateway', relation: 'orders::payment-gateway', description: 'Hands funds over', technology: 'HTTPS' })
    await writes.add(landscape, {
      thing: 'flow', name: 'Join gateways', overview: 'Moves funds between gateways.',
      steps: steps('| [Card gateway](billing::card-gateway) | [Gateway](orders::payment-gateway) | Moves |'),
    })

    const combined = await loadAnnotatedArchitecture(landscape)
    expect(combined.relationships.some(rel => rel.source === rel.target)).toBe(false)
    expect(combined.relationships.some(rel => rel.source === 'orders::payment-gateway' && rel.target === 'orders::payment-gateway')).toBe(false)
    expect(combined.flows.some(item => item.id === 'join-gateways')).toBe(false)
  })
})

test.concurrent('a project draft that connects to the replaced system keeps its connection and crosses out only its own gateway', async () => {
  await withLandscape(async (landscape, billing) => {
    await writes.draft(billing, [
      '---', 'title: Refund notices', '---', '',
      'Tells the worker when a refund is issued.', '',
      '## Parts', '', '- ~~[Card gateway](card-gateway)~~', '',
      '## Connections', '', '- [Card gateway](card-gateway) → [Worker](worker) (HTTPS): Confirms the refund', '',
    ].join('\n'))

    const combined = await loadAnnotatedArchitecture(landscape)
    const draft = combined.drafts.find(item => item.id === 'billing::refund-notices')
    expect(draft?.connections).toEqual([
      { source: 'orders::payment-gateway', target: 'billing::worker', description: 'Confirms the refund', technology: 'HTTPS' },
    ])
    expect(draft?.parts.flatMap(part => 'id' in part ? [[part.id, part.state]] : [])).toEqual([['billing::card-gateway', 'leaving']])
  })
})

test.concurrent('removing a shared relationship from the combined map finds the stored row, which a live relationship keeps', async () => {
  await withLandscape(async (landscape, billing) => {
    const workerDocument = path.join(billing, 'groma/systems/service/containers/api/components/worker.md')
    const before = await readFile(workerDocument, 'utf8')
    await expect(writes.remove(landscape, { id: 'src/worker.ts', relation: 'card-gateway', relationProject: 'billing' }))
      .rejects.toThrow('only stale relationships and relationships with a virtual component can be removed')
    expect(await readFile(workerDocument, 'utf8')).toBe(before)
  })
})
