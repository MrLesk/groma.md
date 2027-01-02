import { expect, test } from 'bun:test'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import { mountProjects } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/flows')
const steps = (...rows: string[]) => ['| From | To | Action |', '| --- | --- | --- |', ...rows].join('\n')

/** Only the parent knows that billing's card gateway and the payment gateway in orders are one system. */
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
    await writes.add(billing, { thing: 'external', name: 'Card gateway', overview: 'Refunds cards.' })
    await writes.add(billing, { thing: 'relation', name: 'src/worker.ts', relation: 'card-gateway', description: 'Refunds a payment', technology: 'HTTPS' })
    await writeFile(path.join(landscape, 'groma/relationships.md'), [
      '---', 'type: Groma Relationships', 'title: Relationships', '---', '',
      '## System mappings', '', '| External ID | Represents |', '| --- | --- |',
      '| `card-gateway` | [Payment gateway](../orders/groma/externals/payment-gateway.md) |', '',
    ].join('\n'))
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

test.concurrent('a project edit from the combined map is checked against the flow over the shared relationship', async () => {
  await withLandscape(async (landscape, billing) => {
    await writes.add(billing, { thing: 'external', name: 'Bank', overview: 'Settles transfers.' })
    await writes.setSystemMapping(landscape, { externalId: 'bank', targetId: 'orders::payment-gateway' })
    await writes.add(billing, { thing: 'relation', name: 'src/worker.ts', relation: 'bank', description: 'Settles transfers', technology: 'HTTPS' })
    await writes.add(landscape, {
      thing: 'flow', name: 'Settle refunds', overview: 'Settles one refund.',
      steps: steps('| [Worker](billing::worker) | [Gateway](orders::payment-gateway) | Settles |'),
    })

    // A second mapping can supply the same step. Removing the last one would leave the flow unreadable.
    await writes.setSystemMapping(landscape, { externalId: 'card-gateway', targetId: null })
    const file = path.join(landscape, 'groma/relationships.md')
    const mapped = await readFile(file, 'utf8')
    await expect(writes.setSystemMapping(landscape, { externalId: 'bank', targetId: null })).rejects.toThrow('settle-refunds')
    expect(await readFile(file, 'utf8')).toBe(mapped)
    await writes.setSystemMapping(landscape, { externalId: 'card-gateway', targetId: 'orders::payment-gateway' })

    // The bank row still supplies the flow's step, so the card row may move to another element.
    await writes.edit(landscape, { id: 'src/worker.ts', relation: 'card-gateway', storedIn: { project: 'billing' }, newTarget: 'requester' })
    const workerDocument = path.join(billing, 'groma/systems/service/containers/api/components/worker.md')
    const before = await readFile(workerDocument, 'utf8')
    await expect(writes.edit(landscape, { id: 'src/worker.ts', relation: 'bank', storedIn: { project: 'billing' }, newTarget: 'journal' }))
      .rejects.toThrow('cannot change relationship: used by flows settle-refunds')
    expect(await readFile(workerDocument, 'utf8')).toBe(before)
  })
})

test.concurrent('one mapping shares every matching external on this map and can be changed or removed', async () => {
  await withLandscape(async landscape => {
    for (const record of ['index.md', 'project.md', 'externals']) {
      await cp(path.join(fixture, 'groma', record), path.join(landscape, 'groma', record), { recursive: true })
    }
    await writes.add(landscape, { thing: 'relation', name: 'orders/src/worker.ts', relation: 'billing::journal', description: 'Records work', technology: 'HTTPS' })
    const journals = async () => {
      const map = await loadAnnotatedArchitecture(landscape)
      return map.elements.filter(element => element.id.endsWith('journal')).map(element => element.id).sort()
    }

    expect(await journals()).toEqual(['billing::journal', 'journal', 'orders::journal'])
    await writes.setSystemMapping(landscape, { externalId: 'journal', targetId: 'journal' })
    expect(await journals()).toEqual(['journal'])
    const combined = await loadAnnotatedArchitecture(landscape)
    expect(combined.relationships.filter(rel => rel.target === 'journal').map(rel => rel.source).sort())
      .toEqual(['billing::entry', 'orders::entry', 'orders::worker'])

    await writes.setSystemMapping(landscape, { externalId: 'journal', targetId: 'orders::journal' })
    expect(await journals()).toEqual(['orders::journal'])
    await writes.setSystemMapping(landscape, { externalId: 'journal', targetId: null })
    expect(await journals()).toEqual(['billing::journal', 'journal', 'orders::journal'])
    const restored = await loadAnnotatedArchitecture(landscape)
    expect(restored.relationships.some(rel => rel.source === 'orders::worker' && rel.target === 'billing::journal')).toBe(true)
    expect(restored.relationships.some(rel => rel.source === 'billing::worker' && rel.target === 'orders::payment-gateway')).toBe(true)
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
    await expect(writes.remove(landscape, { id: 'src/worker.ts', relation: 'card-gateway', storedIn: { project: 'billing' } }))
      .rejects.toThrow('only stale relationships and relationships with a virtual component can be removed')
    expect(await readFile(workerDocument, 'utf8')).toBe(before)
  })
})
