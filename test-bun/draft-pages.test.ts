import { expect, test } from 'bun:test'
import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { EMPTY_WORK_SOURCE } from '@groma/work-source'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import type { StructuralResult } from '../src/curate.ts'
import type { AnnotatedArchitectureModel } from '../src/types.ts'
import { createWebMapSession } from '../src/viewers/web/map-session.ts'
import { mountProjects, okfFixtureRoot, repositoryRoot, withFixture } from './helpers.ts'

/** Every form that a page can have, written the short way a person or an agent writes it. */
const reviews = `---
title: Product reviews
owner: Community team
groma:
  icons: {reviews: star}
  tags: {reviews: [community]}
---

Customers say what they think.

## Parts

- [Api](api): Answers for reviews too
  - **Reviews** (component, TypeScript): Stores what customers say
    > A review needs a rating.
  - [Commerce](api-commerce)
    - **Discounts** (component)
  - **Community** (group)
    - **Badges**
- **Depot** (system)
  - **Worker** (container, Node.js (LTS))
    - **Report**
- **Editor** (person): Reads the reviews
- **Spam check** (external system)
- ~~[Orders](orders)~~

## Connections

- [Buyer](buyer) -> Reviews (HTTPS): Writes a review
- Reviews → Spam check: Asks about every text
- [Buyer](buyer) → [Orders](orders): Compares prices

## Flow: Write a review

Happens after the delivery.

1. [Buyer](buyer) → Reviews: Writes it
2. Reviews → Spam check: Asks

## Open questions

- **Rules**: Who deletes a review?
- ~~Can a buyer write twice?~~ No.
- Written → checked → shown, or shown at once?
`

async function draftPage(root: string, id: string): Promise<string> {
  return readFile(path.join(root, `groma/drafts/${id}.md`), 'utf8')
}

async function store(root: string, page: string): Promise<StructuralResult> {
  return await writes.draft(root, page) as StructuralResult
}

function part(world: AnnotatedArchitectureModel, id: string) {
  return world.elements.find(element => element.id === id)
}

test.concurrent('a page puts its parts, connections and flows on the map, and storing it again changes nothing', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const { id } = await store(root, reviews)
    expect(id).toBe('product-reviews')

    const world = await loadAnnotatedArchitecture(root)
    const planned = world.elements.filter(element => element.draft === id)
    expect(new Map(planned.map(element => [element.id, [element.kind, element.parent, element.group]]))).toEqual(new Map([
      ['reviews', ['component', 'api', undefined]],
      ['discounts', ['component', 'api', 'api-commerce']],
      ['badges', ['component', 'api', 'api-community']],
      ['depot', ['system', null, undefined]],
      ['worker', ['container', 'depot', undefined]],
      ['report', ['component', 'worker', undefined]],
      ['editor', ['actor', null, undefined]],
      ['spam-check', ['system', null, undefined]],
    ]))
    expect(planned.every(element => element.origin === 'draft')).toBe(true)
    expect(part(world, 'reviews')).toMatchObject({
      title: 'Reviews', technology: 'TypeScript', description: 'Stores what customers say', overview: 'A review needs a rating.',
      icon: 'star', tags: ['community'],
    })
    expect(part(world, 'worker')?.technology).toBe('Node.js (LTS)')
    expect(part(world, 'spam-check')?.external).toBe(true)
    expect(world.groups.find(group => group.id === 'api-community')?.draft).toBe(id)
    expect(world.relationships.filter(row => row.draft === id).map(row => [row.source, row.target, row.technology, row.origin])).toEqual([
      ['buyer', 'reviews', 'HTTPS', 'draft'], ['reviews', 'spam-check', '', 'draft'], ['buyer', 'orders', '', 'draft'],
    ])
    expect(world.flows.find(flow => flow.draft === id)?.steps.map(step => [step.source, step.target, step.action])).toEqual([
      ['buyer', 'reviews', 'Writes it'], ['reviews', 'spam-check', 'Asks'],
    ])
    const draft = world.drafts.find(candidate => candidate.id === id)!
    expect(draft.outcome).toContain('Who deletes a review?')
    expect(draft.parts).toContainEqual({ state: 'current', id: 'api', change: 'Answers for reviews too' })
    expect(draft.parts).toContainEqual({ state: 'leaving', id: 'orders' })

    const stored = await draftPage(root, id)
    expect(stored).toContain('owner: Community team')
    for (const again of [reviews, stored]) {
      expect(await store(root, again)).toMatchObject({ id, created: [], changed: [] })
      expect(await draftPage(root, id)).toBe(stored)
    }
    expect(await loadAnnotatedArchitecture(root)).toEqual(world)
  })
})

test.concurrent('a page with the title of a stored draft replaces it, and a renamed part keeps the id that tasks reference', async () => {
  await withFixture(okfFixtureRoot, async root => {
    await store(root, reviews)
    const { id } = await store(root, '---\ntitle: Product reviews\n---\n\n## Parts\n\n- [Api](api)\n  - **Opinions** `reviews`\n')
    const world = await loadAnnotatedArchitecture(root)
    expect(world.drafts.map(draft => draft.id)).toEqual(['next', id])
    expect(world.elements.filter(element => element.draft === id).map(element => [element.id, element.title])).toEqual([['reviews', 'Opinions']])
    // The plan of another draft holds its ids, so a part of the same name gets a longer one.
    await store(root, '---\ntitle: Ratings\n---\n\n## Parts\n\n- [Api](api)\n  - **Stock**\n')
    expect((await loadAnnotatedArchitecture(root)).elements.filter(element => element.title === 'Stock').map(element => element.id).sort())
      .toEqual(['api-stock', 'stock'])
  })
})

test.concurrent('accepting a part preserves an explicit connection to another planned part with the same title', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const { id } = await store(root, '---\ntitle: Twin plans\n---\n## Parts\n- **Pay** (external system)\n- **Pay** `other-pay` (external system)\n## Connections\n- [Orders](orders) -> `other-pay` (HTTP): Requests\n')
    await writes.approve(root, { id })
    await writes.accept(root, { id: 'pay' })
    const world = await loadAnnotatedArchitecture(root)
    const draft = world.drafts.find(page => page.id === id)
    expect(draft?.approved).toBe(true)
    expect(draft?.problem).toBeUndefined()
    expect(world.relationships.some(row => row.source === 'orders' && row.target === 'other-pay')).toBe(true)
    await writes.accept(root, { id: 'other-pay' })
  })
})

test.concurrent('two pages that plan a part of the same name keep the ids the map shows when they are stored and approved again', async () => {
  await withFixture(okfFixtureRoot, async root => {
    // Two branches planned the same part without seeing each other, and Git merged them.
    const names = ['first-plan', 'second-plan']
    for (const id of names) {
      await writeFile(path.join(root, `groma/drafts/${id}.md`), `---\ntype: Draft\ntitle: ${id}\ngroma: {id: ${id}}\n---\n\n## Parts\n\n- [Api](api)\n  - **Reviews**\n`)
    }
    const planned = async () => {
      const { elements } = await loadAnnotatedArchitecture(root)
      return elements.filter(({ draft }) => draft !== undefined && names.includes(draft)).map(({ id, draft }) => [draft, id])
    }
    const ids = [['first-plan', 'reviews'], ['second-plan', 'api-reviews']]
    expect(await planned()).toEqual(ids)
    for (const id of names) {
      await store(root, await draftPage(root, id))
      const { plan } = (await loadAnnotatedArchitecture(root)).drafts.find(draft => draft.id === id)!
      await writes.approve(root, { id, plan })
      expect(await planned()).toEqual(ids)
    }
  })
})

test.concurrent('a page with lines that cannot be read stores nothing and names each of them', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const page: [line: string, atFault?: 'wrong'][] = [
      // A component has the id that this page wants for itself.
      ['---', 'wrong'], ['title: Broken'], ['groma: {id: orders}'], ['---'], [''],
      ['## Parts'], [''],
      ['Some prose between the lines', 'wrong'],
      ['- [Api](api)'],
      ['  - Reviews (component): Neither bold nor a link', 'wrong'],
      ['  - [Missing](missing)', 'wrong'],
      ['  - **Good** (component)'],
      // Nothing tells whether this is a component or something else.
      ['  - **Ledger** (table)', 'wrong'],
      ['- **Alone** (component)', 'wrong'],
      ['- **Desk** (table)', 'wrong'],
      [''],
      ['## Connections'], [''],
      ['- [Buyer](buyer) → Good: Fine'],
      ['- [Buyer](buyer) and Good', 'wrong'],
      ['- [Buyer](buyer) → Nobody: No such part', 'wrong'],
      ['- [Buyer](buyer) → [Api](api): A container', 'wrong'],
      [''],
      ['## Flow: Empty', 'wrong'],
      [''],
      // The map shows nothing of a plan that stands under any other heading.
      ['## Components'], [''],
      ['- [Api](api)'],
      ['  - **Late** (component): Stands under the wrong heading', 'wrong'],
      ['  - ~~[Orders](orders)~~', 'wrong'],
      [''],
      ['## Steps'], [''],
      ['1. [Buyer](buyer) → Good: Fine', 'wrong'],
    ]
    const refusal = await store(root, page.map(([line]) => line).join('\n')).then(() => '', error => (error as Error).message)
    const named = [...refusal.matchAll(/line (\d+)/g)].map(match => Number(match[1]))
    expect(new Set(named)).toEqual(new Set(page.flatMap(([, atFault], index) => atFault === undefined ? [] : index + 1)))
    expect(await readdir(path.join(root, 'groma/drafts'))).toEqual(['next.md'])
  })
})

test.concurrent('an approval holds for the plan a person saw: a moved part keeps it, a changed plan and a sent status do not have it', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const { id } = await store(root, reviews.replace('---\n', '---\nstatus: stable\n'))
    const loaded = async () => (await loadAnnotatedArchitecture(root)).drafts.find(draft => draft.id === id)!
    const read = await loaded()
    expect(read.approved).toBe(false)

    await writes.approve(root, { id, plan: read.plan })
    expect((await loaded()).approved).toBe(true)
    const approved = await draftPage(root, id)
    await store(root, approved.replace('groma:\n', 'groma:\n  places: {reviews: [4, 2]}\n').replace('Reads the reviews', 'Reads  the reviews'))
    expect((await loaded()).approved).toBe(true)
    expect(await draftPage(root, id)).toContain('reviews: [4, 2]')

    await store(root, approved.replace('Reads the reviews', 'Deletes bad reviews'))
    expect((await loaded()).approved).toBe(false)
    await expect(writes.approve(root, { id, plan: read.plan })).rejects.toThrow('changed')
    expect((await loaded()).approved).toBe(false)
  })
})

test.concurrent('an agent that sends a page again moves nothing that a person placed, except a part it gives another surface', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const { id } = await store(root, reviews)
    const placed = (await draftPage(root, id)).replace('groma:\n', 'groma:\n  places: {"island:external": [40, 2], api-community: [6, 1], badges: [1, 1], discounts: [4, 2]}\n')
    await store(root, placed)
    // Discounts leaves its group and stands on the container now, so its old place in the group means nothing.
    await store(root, reviews.replace('    - **Discounts** (component)\n', '  - **Discounts** (component)\n'))
    const draft = (await loadAnnotatedArchitecture(root)).drafts.find(candidate => candidate.id === id)!
    expect(draft.places).toEqual({ 'island:external': [40, 2], 'api-community': [6, 1], badges: [1, 1] })
  })
})

test.concurrent('the map of a superproject approves its own draft and one of a mounted project', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/empty-project'), async root => {
    for (const project of ['front', 'back']) await cp(path.join(repositoryRoot, 'test/fixtures/flows'), path.join(root, project), { recursive: true })
    await mountProjects(root, ['./front', './back'])
    await store(root, '---\ntitle: Shared prices\n---\n\n## Connections\n\n- [Worker](front::worker) → [Entry](back::entry) (HTTPS): Asks for prices\n')
    await store(path.join(root, 'front'), '---\ntitle: Price list\n---\n\n## Parts\n\n- [Api](api)\n  - **Prices**\n')
    const approved = async () => (await loadAnnotatedArchitecture(root)).drafts.map(draft => [draft.id, draft.approved])
    expect(await approved()).toEqual([['shared-prices', false], ['front::price-list', false]])

    const map = await createWebMapSession(root, { scan: false, workSource: EMPTY_WORK_SOURCE })
    try {
      for (const id of ['shared-prices', 'front::price-list']) {
        const answer = await map.fetch(new Request('http://localhost/approve', { method: 'POST', body: JSON.stringify({ id }) }))
        expect(answer.status, await answer.text()).toBe(200)
      }
    } finally { await map.close() }
    expect(await approved()).toEqual([['shared-prices', true], ['front::price-list', true]])
  })
})

test.concurrent('sharing a gateway keeps a draft editable and omits a flow that loses a step', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/empty-project'), async root => {
    const billing = path.join(root, 'billing')
    const orders = path.join(root, 'orders')
    for (const project of [billing, orders]) await cp(path.join(repositoryRoot, 'test/fixtures/flows'), project, { recursive: true })
    await mountProjects(root, ['./billing', './orders'])
    await writes.add(orders, { thing: 'external', name: 'Payment gateway', overview: 'Takes payments.' })
    await writes.add(billing, { thing: 'external', name: 'Card gateway', overview: 'Takes cards.' })
    await writes.add(billing, { thing: 'relation', name: 'src/entry.ts', relation: 'card-gateway', description: 'Checks a card', technology: 'HTTPS' })
    await writes.add(root, {
      thing: 'relation', name: 'billing::card-gateway', relation: 'orders::payment-gateway',
      description: 'Hands request over', technology: 'HTTPS',
    })
    const { id } = await store(root, `---
title: Plan handover
---

## Connections

- [Worker](billing::worker) → [Card](billing::card-gateway) (HTTPS): Sends request
- [Payment](orders::payment-gateway) → [Card](billing::card-gateway) (HTTPS): Sends receipt

## Flow: Hand over a request

1. [Worker](billing::worker) → [Card](billing::card-gateway): Sends request
2. [Card](billing::card-gateway) → [Payment](orders::payment-gateway): Hands request over

## Flow: Switch gateways

1. [Payment](orders::payment-gateway) → [Card](billing::card-gateway): Sends receipt

## Flow: Send a request

1. [Entry](billing::entry) → [Card](billing::card-gateway): Checks card
2. [Worker](billing::worker) → [Card](billing::card-gateway): Sends request
`)
    const stored = await draftPage(root, id)
    await writes.setSystemMapping(root, { externalId: 'card-gateway', targetId: 'orders::payment-gateway' })
    const world = await loadAnnotatedArchitecture(root)
    const connections = world.relationships.filter(row => row.draft === id)
    const flows = world.flows.filter(flow => flow.draft === id)
    const survivingPair = ['billing::worker', 'orders::payment-gateway']
    expect(connections.map(row => [row.source, row.target])).toEqual([survivingPair])
    expect(flows.map(flow => [flow.id, flow.steps.map(step => [step.source, step.target])]))
      .toEqual([['send-a-request', [['billing::entry', 'orders::payment-gateway'], survivingPair]]])
    expect(world.drafts.find(draft => draft.id === id)?.flows).toHaveLength(1)
    await store(root, stored)
    expect(await draftPage(root, id)).toBe(stored)
  })
})

test.concurrent('a page that no longer fits says so and plans nothing, while the map and the other drafts stay', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const { id } = await store(root, reviews)
    // Someone deletes a record in Git without looking at the drafts.
    await rm(path.join(root, 'groma/actors/buyer.md'))
    const world = await loadAnnotatedArchitecture(root)
    const draft = world.drafts.find(candidate => candidate.id === id)!
    expect(draft.problem).toContain('Buyer')
    expect(world.elements.filter(element => element.draft === id)).toEqual([])
    expect(part(world, 'stock')?.draft).toBe('next')
    expect(part(world, 'orders')?.origin).toBe('observed')
  })
})

test.concurrent('a draft follows what changes under it: a renamed surface, and a part that it wants to go', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const { id } = await store(root, [
      '---', 'title: Reviews over orders', 'groma:', '  icons: {api-community: star}', '---', '',
      '## Parts', '', '- [Api](api)', '  - **Community** (group)', '    - **Reviews**', '  - ~~[Orders](orders)~~', '',
      '## Connections', '', '- [Buyer](buyer) → Reviews: Writes a review', '',
    ].join('\n'))
    await writes.edit(root, { id: 'api', newId: 'backend' })
    const renamed = await loadAnnotatedArchitecture(root)
    expect(part(renamed, 'reviews')).toMatchObject({ parent: 'backend', group: 'api-community' })
    expect(renamed.groups.find(group => group.id === 'api-community')).toMatchObject({ draft: id, icon: 'star' })

    // The plan names both. It needs the person, and it wants the component to go.
    await writes.edit(root, { id: 'orders', detach: ['src/core.ts'] })
    await expect(writes.remove(root, { id: 'buyer' })).rejects.toThrow(id)
    await writes.remove(root, { id: 'orders' })
    const draft = (await loadAnnotatedArchitecture(root)).drafts.find(candidate => candidate.id === id)!
    expect(draft.problem).toBeUndefined()
    expect(draft.parts).toContainEqual({ state: 'gone', title: 'Orders' })
  })
})

test.concurrent('a draft is removed while a hidden file lies beside its page', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/edit'), async root => {
    const { id } = await store(root, '---\ntitle: Search\n---\n\n## Parts\n\n- [Api](api)\n  - **Finder**\n')
    await writeFile(path.join(root, 'groma/drafts/.DS_Store'), '')
    await writes.remove(root, { id })
    expect((await loadAnnotatedArchitecture(root)).drafts).toEqual([])
  })
})

test.concurrent('removing a draft drops its page, and with the last page the empty folder leaves the index', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/edit'), async root => {
    const index = path.join(root, 'groma/index.md')
    const { id } = await store(root, '---\ntitle: Search\n---\n\n## Parts\n\n- [Api](api)\n  - **Finder**\n')
    expect(await readFile(index, 'utf8')).toContain('drafts/')
    await expect(writes.remove(root, { id: 'finder' })).rejects.toThrow(id)
    await writes.remove(root, { id })
    const world = await loadAnnotatedArchitecture(root)
    expect(world.drafts).toEqual([])
    expect(part(world, 'finder')).toBeUndefined()
    expect(await readFile(index, 'utf8')).not.toContain('drafts/')
  })
})

test.concurrent('text that looks like Markdown in names and descriptions reads back as it was', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const file = path.join(root, 'groma/systems/shop/containers/api/container.md')
    await writeFile(file, (await readFile(file, 'utf8')).replace('title: Api', 'title: "Api [v2]: `core` (new)"'))
    const { id } = await store(root, [
      '---', 'title: "Names: a test"', '---', '', '## Parts', '',
      '- [Whatever](api)', '  - **Search: fast (beta)** (component, C# (.NET 9)): Finds a → b, *quickly* (soon)', '',
      '## Connections', '', '- [Buyer](buyer) → **Search: fast (beta)** (HTTPS): Asks: what?', '',
    ].join('\n'))
    const world = await loadAnnotatedArchitecture(root)
    const planned = world.elements.find(element => element.draft === id)!
    expect(planned).toMatchObject({ title: 'Search: fast (beta)', technology: 'C# (.NET 9)', description: 'Finds a → b, *quickly* (soon)' })
    expect(world.relationships.find(row => row.draft === id)?.description).toBe('Asks: what?')
    const stored = await draftPage(root, id)
    expect(await store(root, stored)).toMatchObject({ created: [], changed: [] })
  })
})
