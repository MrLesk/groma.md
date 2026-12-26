import { expect, test } from 'bun:test'
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import type { AnnotatedArchitectureModel } from '../src/types.ts'
import { mountProjects, okfFixtureRoot, repositoryRoot, withFixture } from './helpers.ts'

const fixture = path.join(repositoryRoot, 'test/fixtures/drafts-1.0.0')

/** Every architecture record of a project with its text. */
async function records(root: string): Promise<Map<string, string>> {
  const names = await readdir(path.join(root, 'groma'), { recursive: true })
  const markdown = names.filter(name => name.endsWith('.md')).sort()
  return new Map(await Promise.all(markdown.map(async name =>
    [name.replaceAll('\\', '/'), await readFile(path.join(root, 'groma', name), 'utf8')] as const)))
}

function origins(world: AnnotatedArchitectureModel): Record<string, string> {
  return Object.fromEntries(world.elements.map(element => [element.id, element.draft === undefined ? element.origin : `drafted by ${element.draft}`]))
}

function withoutColors(world: AnnotatedArchitectureModel) {
  return { ...world, elements: world.elements.map(({ color: _, ...element }) => element) }
}

function plannedEnds(world: AnnotatedArchitectureModel): string[] {
  return world.relationships.filter(row => row.origin === 'draft').map(row => `${row.source}>${row.target} ${row.draft}`).sort()
}

test.concurrent('rejecting a draft leaves the original 1.0.0 files exactly as they were', async () => {
  await withFixture(fixture, async root => {
    const before = await records(root)
    await expect(writes.draft(root, '---\ntitle: Invalid\n---\n## Parts\n- **Invalid** (component)\n')).rejects.toThrow('container')
    expect(await records(root)).toEqual(before)

    await writes.draft(root, '---\ntitle: New draft\n---\nPublish reviews.\n')
    const after = await records(root)
    expect(after.get('drafts/new-draft.md')).toContain('Publish reviews.')
    expect(after.get('drafts/drafted-parts.md')).toContain('Wish list')
  })
})

test.concurrent('conversion refuses an ordinary note where the new page would go', async () => {
  await withFixture(fixture, async root => {
    await writeFile(path.join(root, 'groma/drafts/drafted-parts.md'), '# My note\n')
    const before = await records(root)
    await expect(writes.edit(root, { id: 'stock', color: 'blue' })).rejects.toThrow('drafted-parts.md')
    expect(await records(root)).toEqual(before)
  })
})

test.concurrent('creating and removing a draft leave an ordinary note alone', async () => {
  await withFixture(okfFixtureRoot, async root => {
    await writeFile(path.join(root, 'groma/drafts/notes.md'), '# My note\n')
    const before = await records(root)
    await expect(writes.draft(root, '---\ntitle: Notes\n---\nPublish reviews.\n')).rejects.toThrow('notes.md')
    await expect(writes.remove(root, { id: 'notes' })).rejects.toThrow('notes')
    expect(await records(root)).toEqual(before)
  })
})

test.concurrent('accepting a planned part refuses an occupied record path before changing the plan', async () => {
  await withFixture(okfFixtureRoot, async root => {
    await writeFile(path.join(root, 'groma/externals/pay.md'), '# My note\n')
    await writes.draft(root, '---\ntitle: Payment plan\n---\n## Parts\n- **Pay** (external system)\n')
    await writes.approve(root, { id: 'payment-plan' })
    const before = await records(root)
    await expect(writes.accept(root, { id: 'pay' })).rejects.toThrow('pay.md')
    expect(await records(root)).toEqual(before)
  })
})

test.concurrent('drafts that groma 1.0.0 stored load as pages, and the next write stores them so without losing text', async () => {
  await withFixture(fixture, async root => {
    const old = await records(root)
    const world = await loadAnnotatedArchitecture(root)
    expect(await records(root)).toEqual(old)

    expect(origins(world)).toEqual({
      buyer: 'observed', shop: 'observed', api: 'observed', orders: 'observed', stock: 'observed',
      // The 1.0.0 scan had found code for this one, so it exists, and so does the container it stands on.
      'review-service': 'observed', 'review-store': 'observed',
      'review-form': 'drafted by product-reviews', report: 'drafted by product-reviews', 'wish-list': 'drafted by drafted-parts',
    })
    expect(plannedEnds(world)).toEqual(['buyer>review-form product-reviews', 'orders>stock product-reviews'])
    expect(world.flows.map(flow => [flow.title, flow.draft])).toEqual([['Write a review', 'product-reviews']])
    expect(world.elements.filter(element => element.group === 'api-feedback').map(element => element.id)).toEqual(['orders', 'review-form'])
    expect(world.drafts.map(draft => [draft.id, draft.approved, draft.problem])).toEqual([
      ['drafted-parts', false, undefined], ['product-reviews', false, undefined],
    ])

    await writes.edit(root, { id: 'stock', color: 'blue' })
    const stored = await records(root)
    expect([...old.keys()].filter(name => !stored.has(name))).toEqual([
      'flows/write-a-review.md', 'systems/shop/containers/api/components/review-form.md', 'systems/shop/containers/api/components/wish-list.md',
      'systems/shop/containers/review-service/components/report.md',
    ])
    expect([...stored.values()].filter(text => /Draft relationships|^ {2}draft:/m.test(text))).toEqual([])
    const texts = [...stored.values()].join('\n')
    for (const text of ['Takes a review from the customer.', 'Remembers wishes', '- Prices', 'Prints the best reviews.', 'How a review arrives.', 'Asks for a review']) {
      expect(texts).toContain(text)
    }
    expect(withoutColors(await loadAnnotatedArchitecture(root))).toEqual(withoutColors(world))
  })
})

test.concurrent('a superproject flow over something that is only planned stays off the map until that is built', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/empty-project'), async root => {
    // The folder of a project can also have the name .groma.
    await cp(path.join(fixture, 'groma'), path.join(root, 'shop/.groma'), { recursive: true })
    await mkdir(path.join(root, 'shop/.groma/externals'))
    await writeFile(path.join(root, 'shop/.groma/externals/spam-check.md'),
      '---\ntype: C4 System\ntitle: Spam check\nstatus: draft\ngroma:\n  id: spam-check\n---\n\nKnows spam.\n')
    const buyer = path.join(root, 'shop/.groma/actors/buyer.md')
    await writeFile(buyer, `${await readFile(buyer, 'utf8')}| [Buyer](buyer.md) | [Spam check](../externals/spam-check.md) | Sends a text | HTTPS |\n`)
    await cp(path.join(repositoryRoot, 'test/fixtures/flows'), path.join(root, 'back'), { recursive: true })
    await mountProjects(root, ['./shop', './back'])
    const components = 'systems/shop/containers/api/components'
    await writeFile(path.join(root, 'groma/relationships.md'), [
      '---', 'type: Groma Relationships', 'title: Relationships', '---', '', '## Draft relationships', '',
      '| Source | Target | Description | Technology |', '| --- | --- | --- | --- |',
      '| [shop/src/orders.ts](../shop/src/orders.ts) | [back/src/entry.ts](../back/src/entry.ts) | Hands over | HTTPS |', '',
    ].join('\n'))
    const steps = {
      'over-a-planned-connection': `[Orders](../../shop/.groma/${components}/orders.md) | [Entry](../../back/groma/systems/service/containers/api/components/entry.md)`,
      'to-a-planned-part': '[Buyer](../../shop/.groma/actors/buyer.md) | [Spam check](../../shop/.groma/externals/spam-check.md)',
    }
    await mkdir(path.join(root, 'groma/flows'))
    for (const [id, ends] of Object.entries(steps)) {
      await writeFile(path.join(root, `groma/flows/${id}.md`), [
        '---', 'type: Groma Flow', `title: ${id}`, 'groma:', `  id: ${id}`, '---', '', 'How it goes.', '',
        '## Steps', '', '| From | To | Action |', '| --- | --- | --- |', `| ${ends} | Goes on |`, '',
      ].join('\n'))
    }
    const shownFlows = (world: AnnotatedArchitectureModel) => world.flows.map(flow => flow.id).filter(id => id in steps)
    const planned = await loadAnnotatedArchitecture(root)
    expect(plannedEnds(planned)).toContain('shop::orders>back::entry drafted-parts')
    expect(planned.elements.find(element => element.title === 'Spam check')?.origin).toBe('draft')
    expect(shownFlows(planned)).toEqual([])

    await writes.add(root, { thing: 'relation', name: 'shop/src/orders.ts', relation: 'back/src/entry.ts', description: 'Hands over', technology: 'HTTPS' })
    expect(shownFlows(await loadAnnotatedArchitecture(root))).toEqual(['over-a-planned-connection'])
  })
})

test.concurrent('planned rows between the projects of a superproject move to a page of the superproject', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/empty-project'), async root => {
    for (const project of ['front', 'back']) await cp(path.join(repositoryRoot, 'test/fixtures/flows'), path.join(root, project), { recursive: true })
    await mountProjects(root, ['./front', './back'])
    const rows = path.join(root, 'groma/relationships.md')
    await writeFile(rows, [
      '---', 'type: Groma Relationships', 'title: Relationships', '---', '', '## Draft relationships', '',
      '| Source | Target | Description | Technology |', '| --- | --- | --- | --- |',
      '| [front/src/worker.ts](../front/src/worker.ts) | [back/src/entry.ts](../back/src/entry.ts) | Asks for prices | HTTPS |', '',
    ].join('\n'))
    const planned = async () => plannedEnds(await loadAnnotatedArchitecture(root))
    expect(await planned()).toEqual(['front::worker>back::entry drafted-parts'])

    await writes.add(root, { thing: 'relation', name: 'front/src/entry.ts', relation: 'back/src/worker.ts', description: 'Hands over work', technology: 'HTTPS' })
    expect(await readFile(rows, 'utf8')).not.toContain('Asks for prices')
    expect(await readFile(path.join(root, 'groma/drafts/drafted-parts.md'), 'utf8')).toContain('Asks for prices')
    expect(await planned()).toEqual(['front::worker>back::entry drafted-parts'])
  })
})
