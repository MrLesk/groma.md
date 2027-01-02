import { expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { type AddInput, writes } from '../src/authoring.ts'
import { annotateArchitecture, loadAnnotatedArchitecture } from '../src/core.ts'
import { loadArchitecture } from '../src/architecture-reader.ts'
import type { StructuralResult } from '../src/curate.ts'
import { findRecords } from '../src/search.ts'
import { parseListWindow } from '../src/list-window.ts'
import type { ListWindowInput } from '../src/list-window.ts'
import { boundaryRelationships, fileConnections, renderPlainRecord, renderPlainWorld, rootRelationships } from '../src/plain-world.ts'
import type { PlainRelationship } from '../src/plain-world.ts'
import { mountProjects, withFixture } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/flows')
const plainViewFixture = path.resolve(import.meta.dir, '../test/fixtures/plain-view')
const viewerViewFixture = path.resolve(import.meta.dir, '../test/fixtures/viewer-view')

async function loadFixture() {
  return annotateArchitecture(await withFixture(fixture, loadArchitecture))
}

test.concurrent('find matches literal words across saved fields and ranks names ahead of prose', async () => {
  const model = await loadFixture()
  const results = findRecords(model, ['EnTrY'])
  expect(results[0]).toContain('entry  component  Entry  api  src/entry.ts')
  expect(results.some(line => line.startsWith('process-request  flow'))).toBe(true)
  expect(findRecords(model, ['request', 'FIRST unit'])).toEqual([expect.stringContaining('Run the first unit')])
  expect(findRecords(model, ['entry', 'coordinates a request.'])[0]).toContain('Coordinates a request.')
  expect(findRecords(model, ['entr.'])).toEqual([])
})

function ends(relationships: readonly PlainRelationship[]): string[] {
  return relationships.map(relationship => `${relationship.source}->${relationship.target}`).sort()
}

test.concurrent('the overview lifts relationships to root elements and drops those inside one system', async () => {
  const world = await loadFixture()
  expect(ends(rootRelationships(world))).toEqual(['requester->service', 'service->journal'])
})

test.concurrent('a drill-down keeps only relationships crossing the element boundary, split by direction', async () => {
  const world = await loadFixture()
  const container = boundaryRelationships(world, 'api')
  expect(ends(container.incoming)).toEqual(['requester->entry'])
  expect(ends(container.outgoing)).toEqual(['entry->journal'])
  const component = boundaryRelationships(world, 'entry')
  expect(ends(component.incoming)).toEqual(['requester->entry', 'worker->entry'])
  expect(ends(component.outgoing)).toEqual(['entry->journal', 'entry->worker'])
})

test.concurrent('a file lists only the rows whose endpoint is that file, not the rows addressed to its owner', async () => {
  const world = await loadFixture()
  const rows = fileConnections(world, 'src/entry.ts')
  expect(ends(rows.incoming)).toEqual(['src/worker.ts->src/entry.ts'])
  expect(ends(rows.outgoing)).toEqual(['src/entry.ts->src/worker.ts'])
})

test.concurrent('a file without relationship rows still answers with its owner and the owner record command', async () => {
  const file = record(plainViewFixture, 'src/routes/orders.ts', false)
  const text = await file({})
  expect(blocks(text).filter(block => block.endsWith('\nnone recorded'))).toHaveLength(2)
  expect(await file({ count: true })).toBe('0')
  expect(text).toEndWith('groma view orders --markdown')
})

type Render = (input: ListWindowInput) => Promise<string>

function overview(root: string): Render {
  return input => renderPlainWorld(root, parseListWindow(input, ['view', '--plain']))
}

function record(root: string, target: string, plain: boolean): Render {
  const command = ['view', target, ...plain ? ['--plain'] : []]
  return async input => {
    const result = await renderPlainRecord(root, target, plain, parseListWindow(input, command))
    expect(result.ok).toBe(true)
    return result.ok ? result.text.trimEnd() : ''
  }
}

/** The printed blocks, without the footer. */
function blocks(text: string): string[] {
  return text.split('\n\n').filter(block => block !== '' && !block.startsWith('Showing '))
}

/**
 * The page after the first `size` items repeats the complete answer's first `headBlocks` blocks, and the two pages'
 * remaining blocks, joined in order, are exactly the complete answer. `size` must end a section so no section title
 * repeats, and the remaining items must fit in one default page.
 */
async function expectPagesRejoin(render: Render, size: number, headBlocks: number): Promise<void> {
  const complete = blocks(await render({}))
  const first = blocks(await render({ maxCount: String(size) }))
  const second = blocks(await render({ skip: String(size) }))
  expect(second.slice(0, headBlocks)).toEqual(complete.slice(0, headBlocks))
  expect([...first, ...second.slice(headBlocks)]).toEqual(complete)
}

test.concurrent('a source file shows only the technology and description its owner declares', async () => {
  const orders = await record(plainViewFixture, 'src/orders.ts', false)({})
  expect(orders).toContain('technology: TypeScript')
  expect(orders).toContain('description: Processes')

  const stock = await record(plainViewFixture, 'src/stock.ts', true)({})
  expect(stock).not.toContain('technology:')
  expect(stock).not.toContain('description:')
})

test.concurrent('consecutive overview pages print the complete answer once, in order', async () => {
  await expectPagesRejoin(overview(viewerViewFixture), 10, 2)
})

test.concurrent('a wide map opens by group and pages wide levels without losing parts', async () => {
  await withFixture(plainViewFixture, async root => {
    const folder = path.join(root, 'groma/systems/shop/containers/api/components')
    const first = await record(root, 'api-fulfilment', true)({})
    expect(first).toContain('orders  component')
    expect(first).toContain('stock  component')
    const ids = Array.from({ length: 125 }, (_, i) => `checkout-${String(i).padStart(3, '0')}`)
    await Promise.all(ids.map(id => writeFile(path.join(folder, `${id}.md`), `---
type: C4 Component
status: stable
title: ${id}
description: ${'店舗'.repeat(65)}
groma:
  id: ${id}
  parent: api
---
`)))
    const map = await overview(root)({})
    expect(map).toContain('(127 parts inside)')
    expect(map).not.toContain('checkout-000')
    const open = record(root, 'api', true)
    const seen: string[] = []
    let skip = '0'
    for (;;) {
      const page = await open({ skip })
      expect(Buffer.byteLength(page + '\n')).toBeLessThanOrEqual(10_000)
      expect(page.split('\n').length).toBeLessThanOrEqual(120)
      seen.push(...[...page.matchAll(/^(checkout-\d+)  component/gm)].map(match => match[1]!))
      const next = /--skip (\d+)/.exec(page)
      if (!next) break
      expect(Number(next[1])).toBeGreaterThan(Number(skip))
      skip = next[1]!
    }
    expect(seen).toEqual(ids)
  })
})

test.concurrent('an empty section and the closing command print on the page that reaches their place', async () => {
  // The overview's empty Flows index sits between two pages, the drill-down ends with an empty section,
  // and the file answer ends with the owner record command.
  await expectPagesRejoin(overview(plainViewFixture), 6, 2)
  await expectPagesRejoin(record(plainViewFixture, 'shop', true), 5, 1)
  await withFixture(fixture, root => expectPagesRejoin(record(root, 'src/entry.ts', false), 1, 1))
})

/** The lines of the answer's Steps section. */
function stepLines(text: string): string[] {
  const steps = blocks(text).find(block => block.startsWith('Steps\n'))
  return steps === undefined ? [] : steps.split('\n').slice(2)
}

test.concurrent('a non-interactive flow view numbers the steps unless the full Markdown is requested', async () => {
  await withFixture(fixture, async root => {
    const cli = path.resolve(import.meta.dir, '../src/cli.ts')
    const view = (...args: string[]) => Bun.$`${process.execPath} ${cli} view process-request ${args}`.cwd(root).quiet().text()
    const text = (await view()).trimEnd()
    expect(text).not.toStartWith('---')
    expect(text).not.toContain('.md')
    expect(blocks(text)[0]).toContain('description: Complete two units of requested work.')
    expect(stepLines(text)).toEqual([
      '1. requester -> entry | Submit the request',
      '2. entry -> worker | Run the first unit',
      '3. worker -> entry | Report progress',
      '4. entry -> worker | Run the second unit',
    ])
    expect(stepLines(await view('--plain', '--skip', '2', '--max-count', '1'))).toEqual(['3. worker -> entry | Report progress'])
    const markdown = await readFile(path.join(root, 'groma/flows/process-request.md'), 'utf8')
    expect(await view('--markdown')).toBe(markdown)
  })
})

test.concurrent('at a superproject root, plain root and mounted flows name the combined map IDs', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-plain-superproject-'))
  try {
    await cp(fixture, path.join(root, 'service'), { recursive: true })
    await mkdir(path.join(root, 'groma'))
    await writeFile(path.join(root, 'groma/config.json'), JSON.stringify({ projects: ['./service'] }))
    const rootFlow = await writes.add(root, {
      thing: 'flow',
      name: 'Hand off work',
      overview: 'The requester hands work to the service.',
      steps: [
        '| From | To | Action |',
        '| --- | --- | --- |',
        '| [Requester](requester) | [Entry](service::entry) | Hand off |',
        '| [Entry](service::entry) | [Worker](service::worker) | Delegate |',
      ].join('\n'),
    })
    expect(stepLines(await record(root, rootFlow, true)({}))).toEqual([
      '1. requester -> service::entry | Hand off',
      '2. service::entry -> service::worker | Delegate',
    ])
    expect(stepLines(await record(root, 'service::process-request', true)({}))[0])
      .toBe('1. requester -> service::entry | Submit the request')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('flows saved in nested superprojects read at the outer root under their project keys', async () => {
  // root -> domain (no bundle of its own) -> commerce (with a bundle) -> front and back; root also mounts identity
  const root = await mkdtemp(path.join(tmpdir(), 'groma-plain-nested-superproject-'))
  try {
    const domain = path.join(root, 'domain')
    const commerce = path.join(domain, 'commerce')
    const front = path.join(commerce, 'front')
    await cp(fixture, front, { recursive: true })
    await cp(fixture, path.join(commerce, 'back'), { recursive: true })
    await cp(fixture, path.join(root, 'identity'), { recursive: true })
    await mountProjects(commerce, ['./front', './back'])
    await cp(path.join(fixture, 'groma/index.md'), path.join(commerce, 'groma/index.md'))
    await cp(path.join(fixture, 'groma/project.md'), path.join(commerce, 'groma/project.md'))
    await mountProjects(domain, ['./commerce'])
    await mountProjects(root, ['./domain', './identity'])
    // Only commerce stores the cross-repository row its flow and the domain's flow step over.
    const handOver: AddInput = {
      thing: 'relation', name: 'front/src/entry.ts', relation: 'back/src/worker.ts', description: 'Hands over work', technology: 'HTTPS',
    }
    await writes.add(commerce, handOver)
    const steps = '| From | To | Action |\n| --- | --- | --- |\n| [Entry](front::entry) | [Worker](back::worker) | Hand over |'
    const commerceFlow = await writes.add(commerce, { thing: 'flow', name: 'Hand over work', overview: 'Front to back.', steps })
    const domainFlow = await writes.add(domain, { thing: 'flow', name: 'Domain hand over', overview: 'Front to back.', steps })

    expect(await overview(root)({})).toContain(`commerce::${commerceFlow}`)
    for (const flow of [`commerce::${commerceFlow}`, `domain::${domainFlow}`]) {
      expect(stepLines(await record(root, flow, true)({}))).toEqual(['1. front::entry -> back::worker | Hand over'])
    }
    expect(await record(root, `domain::${domainFlow}`, false)({})).toStartWith('---')
    expect(stepLines(await record(commerce, commerceFlow, true)({}))).toEqual(['1. front::entry -> back::worker | Hand over'])

    // Only commerce shares the journals. Its flow names the shared target, which front does not call on the outer map.
    await writes.setSystemMapping(commerce, { externalId: 'journal', targetId: 'back::journal' })
    const recordFlow = await writes.add(commerce, {
      thing: 'flow', name: 'Record activity', overview: 'Front logs activity.',
      steps: '| From | To | Action |\n| --- | --- | --- |\n| [Entry](front::entry) | [Journal](back::journal) | Record |',
    })
    expect(await overview(commerce)({})).toContain(recordFlow)
    expect(await overview(root)({})).not.toContain(recordFlow)

    // Only the outer map maps identity to an internal system, so only that map drops the coarse flow.
    await writes.add(front, { thing: 'external', name: 'Identity', overview: 'Checks tokens.' })
    await writes.add(front, { thing: 'relation', name: 'src/entry.ts', relation: 'identity', description: 'Checks tokens', technology: 'HTTPS' })
    const tokenSteps = '| From | To | Action |\n| --- | --- | --- |\n| [Entry](front::entry) | [Identity](front::identity) | Check token |'
    const tokenFlow = await writes.add(commerce, { thing: 'flow', name: 'Check token', overview: 'Front asks identity.', steps: tokenSteps })
    await writes.setSystemMapping(root, { externalId: 'identity', targetId: 'identity::service' })
    expect(await overview(commerce)({})).toContain(tokenFlow)
    expect(await overview(root)({})).not.toContain(tokenFlow)

    // A copy of the same row in the outer root is one interaction on the combined map.
    await writes.add(root, handOver)
    expect(ends(fileConnections(await loadAnnotatedArchitecture(root), 'front/src/entry.ts').outgoing))
      .toEqual(['front/src/entry.ts->back/src/worker.ts', 'front/src/entry.ts->front/src/worker.ts'])

    const flowFile = path.join(commerce, `groma/flows/${commerceFlow}.md`)
    await writeFile(flowFile, (await readFile(flowFile, 'utf8')).replaceAll('back/groma/', 'gone/groma/'))
    await expect(overview(root)({}))
      .rejects.toThrow(`commerce/groma/flows/${commerceFlow}.md: step endpoint does not resolve to an element`)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

const backInStock = `---
title: Back in stock
---

Buyers hear when goods are back.

## Parts

- [Api](api)
  - **Alerts** (component): Tells the buyer when goods are back
- **Mail service** (external system)

## Connections

- [Stock](stock) → Alerts: Reports new goods
- Alerts → Mail service (HTTPS): Sends the alert

## Flow: Goods are back

1. [Stock](stock) → Alerts: Reports the goods
`

test.concurrent('plain views mark what only a draft plans, and a draft prints as the page that stores it', async () => {
  await withFixture(plainViewFixture, async root => {
    const { id } = await writes.draft(root, backInStock) as StructuralResult
    const lines = (await overview(root)({})).split('\n').map(line => line.trim())
    expect(lines.filter(line => line.endsWith(`draft:${id}`)).map(line => line.split('  ')[0])).toEqual([
      'alerts', 'mail-service', 'shop -> mail-service | Sends the alert | HTTPS', 'goods-are-back',
    ])
    expect(lines).toContain(`${id}  Back in stock  waiting for approval`)
    await writes.approve(root, { id })
    expect((await overview(root)({})).split('\n')).toContain(`${id}  Back in stock  approved, 0 of 1 linked to code`)

    const page = await readFile(path.join(root, `groma/drafts/${id}.md`), 'utf8')
    expect(await record(root, id, true)({})).toBe(page.trimEnd())
    // A planned part and a planned flow have no record of their own.
    for (const target of [id, 'alerts', 'goods-are-back']) expect(await record(root, target, false)({})).toBe(page.trimEnd())
    expect(await record(root, 'alerts', true)({})).toContain(`stock -> alerts | Reports new goods  draft:${id}`)
  })
})
