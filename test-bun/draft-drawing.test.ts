import { expect, test } from 'bun:test'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { createScanObservation } from '@groma/scanner'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture, reconcileScanObservations } from '../src/core.ts'
import type { StructuralResult } from '../src/curate.ts'
import {
  drawnId, emptyDraft, newPart, plannedPart, withConnection, withFacts, withoutConnection, withoutPart, withSurface, type Surface,
} from '../src/drafts/edit.ts'
import type { StoreDrawingInput } from '../src/drafts/store.ts'
import type { ArchitectureDraft, PartKind } from '../src/types.ts'
import { okfFixtureRoot, repositoryRoot, withFixture } from './helpers.ts'

const [container, first, second, group, person] = [1, 2, 3, 4, 5].map(drawnId) as [string, string, string, string, string]

function withNew(draft: ArchitectureDraft, id: string, kind: PartKind, title: string, { parentId, group }: Surface): ArchitectureDraft {
  const part = { ...newPart(id, { kind, external: false, title }, parentId), ...(group === undefined ? {} : { group }) }
  return { ...draft, parts: [...draft.parts, part] }
}

/** A new container with two components that nobody has named yet, one of them in a new group, and a person who uses it. */
function drawing(title: string): ArchitectureDraft {
  let draft: ArchitectureDraft = { ...emptyDraft(drawnId(0)), title }
  draft = withNew(draft, person, 'actor', 'Editor', { parentId: null })
  // A person can put the parts down in any order, and rename them at any time.
  draft = withNew(draft, second, 'component', 'Component', { parentId: container, group })
  draft = withNew(draft, group, 'group', 'Index', { parentId: container })
  draft = withNew(draft, first, 'component', 'Component', { parentId: container })
  draft = withNew(draft, container, 'container', 'Container', { parentId: 'shop' })
  draft = withFacts(draft, container, { title: 'Search', technology: 'Go' })
  draft = withConnection(draft, { source: person, target: first }, { description: 'Looks for goods' })
  draft = withConnection(draft, { source: first, target: 'orders' }, { description: 'Uses' })
  return {
    ...draft,
    flows: [{ title: 'Find goods', overview: '', steps: [{ source: person, target: first, action: 'Asks' }] }],
    places: { [container]: [1, 20], [group]: [9, 2], [second]: [1, 1], [first]: [2, 2], [person]: [8, 1] },
  }
}

async function save(root: string, input: StoreDrawingInput): Promise<string> {
  // The page sends a drawing as JSON.
  return (await writes.storeDrawing(root, JSON.parse(JSON.stringify(input)) as StoreDrawingInput) as StructuralResult).id
}

async function stored(root: string, id: string): Promise<ArchitectureDraft> {
  return (await loadAnnotatedArchitecture(root)).drafts.find(draft => draft.id === id)!
}

async function page(root: string, id: string): Promise<string> {
  return readFile(path.join(root, `groma/drafts/${id}.md`), 'utf8')
}

test.concurrent('a drawing becomes one page: its parts get ids from their names, and all that belongs to them follows', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const id = await save(root, { draft: drawing('Site search') })
    expect(id).toBe('site-search')
    const world = await loadAnnotatedArchitecture(root)
    const planned = world.elements.filter(element => element.draft === id)
    expect(new Map(planned.map(element => [element.id, [element.kind, element.parent, element.group]]))).toEqual(new Map([
      ['editor', ['actor', null, undefined]],
      ['search', ['container', 'shop', undefined]],
      ['component', ['component', 'search', 'search-index']],
      ['search-component', ['component', 'search', undefined]],
    ]))
    const draft = await stored(root, id)
    expect(draft.places).toEqual({ search: [1, 20], 'search-index': [9, 2], component: [1, 1], 'search-component': [2, 2], editor: [8, 1] })
    expect(draft.connections.map(({ source, target }) => [source, target])).toEqual([['editor', 'search-component'], ['search-component', 'orders']])
    expect(world.flows.find(flow => flow.draft === id)?.steps.map(step => [step.source, step.target])).toEqual([['editor', 'search-component']])
  })
})

test.concurrent('drawing starts the map of an empty project', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/empty-project'), async root => {
    const alone = withNew({ ...emptyDraft(drawnId(0)), title: 'Music school' }, container, 'system', 'School', { parentId: null })
    const id = await save(root, { draft: alone })
    expect((await loadAnnotatedArchitecture(root)).elements.map(element => [element.id, element.draft])).toEqual([['school', id]])
  })
})

test.concurrent('a drawn change of the plan takes the approval back, a moved part keeps it, and a renamed part keeps its id', async () => {
  await withFixture(okfFixtureRoot, async root => {
    await writes.approve(root, { id: 'next' })
    const opened = await stored(root, 'next')
    await save(root, { opened, draft: { ...opened, places: { stock: [6, 1] } } })
    const moved = await stored(root, 'next')
    expect([moved.approved, moved.places]).toEqual([true, { stock: [6, 1] }])

    await save(root, { opened: moved, draft: withFacts(moved, 'stock', { title: 'Stock check', description: '' }) })
    const renamed = await stored(root, 'next')
    expect([renamed.approved, plannedPart(renamed, 'stock')?.title, renamed.outcome]).toEqual([false, 'Stock check', opened.outcome])
  })
})

test.concurrent('a drawing is not stored over a page that changed meanwhile, nor under the name of another draft', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const opened = await stored(root, 'next')
    await writes.draft(root, (await page(root, 'next')).replace('Checks stock', 'Counts the stock'))
    const before = await page(root, 'next')
    await expect(save(root, { opened, draft: withFacts(opened, 'stock', { title: 'Depot' }) })).rejects.toThrow('changed')
    await expect(save(root, { draft: drawing('next') })).rejects.toThrow('name')
    expect(await page(root, 'next')).toBe(before)
    expect(await readdir(path.join(root, 'groma/drafts'))).toEqual(['next.md'])
  })
})

test.concurrent('a part that is built while a person draws stays built', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const opened = await stored(root, 'next')
    await reconcileScanObservations(root, [createScanObservation({
      scanner: { id: 'typescript', technology: 'fixture', engine: 'fixture', engineVersion: '1' },
      roots: [{ id: 'app', kind: 'project', name: 'Workspace' }],
      files: ['src/core.ts', 'src/stock.ts'].map(file => ({ file, roots: ['app'], symbols: [] })),
      diagnostics: [],
    })])
    await writes.accept(root, { id: 'stock', found: ['src/stock.ts'] })
    const draft = withConnection(withNew(opened, first, 'component', 'Reviews', { parentId: 'api' }), { source: first, target: 'stock' }, {})
    await save(root, { opened, draft })
    const { parts, connections } = await stored(root, 'next')
    expect(parts.map(part => part.state === 'gone' ? part.title : [part.id, part.state])).toEqual([['api', 'current'], ['stock', 'built'], ['reviews', 'planned']])
    expect(connections).toMatchObject([{ source: 'reviews', target: 'stock' }])
  })
})

test.concurrent('a drawing that needs a part which left the map says which one', async () => {
  await withFixture(okfFixtureRoot, async root => {
    await writes.edit(root, { id: 'orders', detach: ['src/core.ts'] })
    await writes.remove(root, { id: 'orders' })
    await expect(save(root, { draft: drawing('Site search') })).rejects.toThrow('orders')
  })
})

test.concurrent('what is taken away while drawing leaves nothing behind that the page would have to name', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const whole = drawing('Site search')
    const editorAlone = withoutPart(whole, container)
    expect([editorAlone.parts.length, editorAlone.connections, editorAlone.flows, editorAlone.places]).toEqual([1, [], [], { [person]: [8, 1] }])
    expect(withoutConnection(whole, { source: person, target: first }).flows).toEqual([])

    // The last component of the new group moves to a container of today, and the group goes.
    const id = await save(root, { draft: withSurface(whole, second, { parentId: 'api' }) })
    expect((await loadAnnotatedArchitecture(root)).groups.map(({ id }) => id)).toEqual(['api-commerce'])
    // It moves on, and its page does not go on naming the container.
    const opened = await stored(root, id)
    await save(root, { opened, draft: withSurface(opened, 'component', { parentId: 'search' }) })
    expect(await page(root, id)).not.toContain('](../systems/shop/containers/api/container.md')
  })
})
