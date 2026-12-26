import { expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { createScanObservation } from '@groma/scanner'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture, reconcileScanObservations } from '../src/core.ts'
import type { StructuralResult } from '../src/curate.ts'
import type { AnnotatedArchitectureModel } from '../src/types.ts'
import { okfFixtureRoot, repositoryRoot, withFixture } from './helpers.ts'

const plan = `---
title: Product reviews
groma:
  icons: {reviews: star}
  tags: {reviews: [community]}
---

## Parts

- [Api](api)
  - [Commerce](api-commerce)
    - **Reviews** (component, TypeScript): Stores what customers say
      > A review needs a rating.
- **Depot** (system): Keeps the goods
  - **Worker** (container): Moves them
    - **Report** (component)
- **Editor** (person): Reads the reviews

## Connections

- [Orders](orders) → Reviews (Function call): Shows the stars
`

function observation(files: string[]) {
  return createScanObservation({
    scanner: { id: 'typescript', technology: 'fixture', engine: 'fixture', engineVersion: '1' },
    roots: [{ id: 'app', kind: 'project', name: 'Workspace' }],
    files: files.map(file => ({ file, roots: ['app'], symbols: [] })),
    diagnostics: [],
  })
}

async function store(root: string, page: string): Promise<string> {
  return (await writes.draft(root, page) as StructuralResult).id
}

function part(world: AnnotatedArchitectureModel, id: string) {
  return world.elements.find(element => element.id === id)
}

function ownerOf(world: AnnotatedArchitectureModel, file: string) {
  return world.elements.find(element => element.code.some(code => code.file === file))
}

test.concurrent('a scan leaves a draft as it is, and what it finds gets an id that no draft plans', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const page = path.join(root, `groma/drafts/${await store(root, plan)}.md`)
    const before = await readFile(page, 'utf8')
    await reconcileScanObservations(root, [observation(['src/core.ts', 'src/reviews.ts'])])
    const world = await loadAnnotatedArchitecture(root)
    expect(await readFile(page, 'utf8')).toBe(before)
    expect(part(world, 'reviews')).toMatchObject({ origin: 'draft', code: [] })
    expect(ownerOf(world, 'src/reviews.ts')).toBeDefined()
  })
})

test.concurrent('an accepted component takes the found files and keeps the id, text, look and place of the plan', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const draft = await store(root, plan)
    await reconcileScanObservations(root, [observation(['src/core.ts', 'src/reviews.ts', 'src/stars.ts'])])
    const found = ownerOf(await loadAnnotatedArchitecture(root), 'src/stars.ts')!
    // The scan saw a call into one of the found parts, and it stays a connection of the accepted one.
    await writes.add(root, { thing: 'relation', name: 'src/core.ts', relation: 'src/reviews.ts', description: 'Reads stars', technology: 'Function call' })

    await writes.accept(root, { id: 'reviews', found: ['src/reviews.ts', found.id] })
    const world = await loadAnnotatedArchitecture(root)
    expect(part(world, 'reviews')).toMatchObject({
      origin: 'observed', parent: 'api', group: 'api-commerce', title: 'Reviews', technology: 'TypeScript',
      description: 'Stores what customers say', overview: 'A review needs a rating.', icon: 'star', tags: ['community'],
    })
    expect(part(world, 'reviews')!.code.map(code => code.file).sort()).toEqual(['src/reviews.ts', 'src/stars.ts'])
    expect(part(world, found.id)).toBeUndefined()
    expect(world.relationships.filter(row => row.target === 'reviews').map(row => [row.source, row.origin])).toEqual([['orders', 'observed']])
    expect(world.drafts.find(candidate => candidate.id === draft)?.parts).toContainEqual({ state: 'built', id: 'reviews' })

    // The same page still asks for the part, and the next scan finds nothing new.
    const page = await readFile(path.join(root, `groma/drafts/${draft}.md`), 'utf8')
    await store(root, plan)
    await reconcileScanObservations(root, [observation(['src/core.ts', 'src/reviews.ts', 'src/stars.ts'])])
    expect(await readFile(path.join(root, `groma/drafts/${draft}.md`), 'utf8')).toBe(page)
    expect((await loadAnnotatedArchitecture(root)).elements).toEqual(world.elements)
  })
})

test.concurrent('accepting a part builds the planned surfaces below it, and a person needs no code', async () => {
  await withFixture(okfFixtureRoot, async root => {
    await store(root, plan)
    await reconcileScanObservations(root, [observation(['src/core.ts', 'src/report.ts'])])
    await writes.accept(root, { id: 'report', found: ['src/report.ts'] })
    await expect(writes.accept(root, { id: 'editor', found: ['src/core.ts'] })).rejects.toThrow('person')
    await writes.accept(root, { id: 'editor' })
    const world = await loadAnnotatedArchitecture(root)
    expect(['depot', 'worker', 'report', 'editor'].map(id => [id, part(world, id)?.parent, part(world, id)?.origin])).toEqual([
      ['depot', null, 'observed'], ['worker', 'depot', 'observed'], ['report', 'worker', 'observed'], ['editor', null, 'observed'],
    ])
    expect(part(world, 'worker')?.description).toBe('Moves them')
  })
})

test.concurrent('a found part with text of its own is not folded into the plan, and a name no scan knows is refused', async () => {
  await withFixture(okfFixtureRoot, async root => {
    await store(root, plan)
    const before = await loadAnnotatedArchitecture(root)
    await expect(writes.accept(root, { id: 'reviews', found: ['orders'] })).rejects.toThrow()
    await expect(writes.accept(root, { id: 'reviews', found: ['src/unknown.ts'] })).rejects.toThrow('src/unknown.ts')
    await expect(writes.accept(root, { id: 'reviews' })).rejects.toThrow('groma accept reviews')
    await expect(writes.accept(root, { id: 'orders', found: ['src/core.ts'] })).rejects.toThrow('orders')
    expect(await loadAnnotatedArchitecture(root)).toEqual(before)
  })
})

test.concurrent('a planned system is built only from parts with code, so not from an external system or a declared component', async () => {
  await withFixture(okfFixtureRoot, async root => {
    await store(root, plan)
    await store(root, '---\ntitle: Payments\n---\n\n## Parts\n\n- **Bank** (external system)\n')
    await writes.accept(root, { id: 'bank' })
    await writes.add(root, { thing: 'component', name: 'Shelf', parent: 'api', overview: 'Stands in the hall.' })
    const before = await loadAnnotatedArchitecture(root)
    for (const id of ['bank', 'shelf']) await expect(writes.accept(root, { id: 'depot', found: [id] })).rejects.toThrow(id)
    expect(await loadAnnotatedArchitecture(root)).toEqual(before)
  })
})

const wholeProject = `---
title: Music school
---

## Parts

- **Music school** (system): Rents instruments
  - **Desk** (container)
    - **Rentals** (component)
`

test.concurrent('the first scan of an empty project puts what it finds on the system that an approved draft plans', async () => {
  for (const approved of [true, false]) {
    await withFixture(path.join(repositoryRoot, 'test/fixtures/empty-project'), async root => {
      const id = await store(root, wholeProject)
      if (approved) await writes.approve(root, { id })
      await reconcileScanObservations(root, [observation(['src/rentals.ts'])])
      const world = await loadAnnotatedArchitecture(root)
      const systems = world.elements.filter(element => element.kind === 'system')
      expect(ownerOf(world, 'src/rentals.ts')?.id).not.toBe('rentals')
      expect(ownerOf(world, 'src/rentals.ts')?.parent === 'music-school').toBe(approved)
      expect(systems.map(system => system.origin).sort()).toEqual(approved ? ['observed'] : ['draft', 'observed'])
      if (approved) expect(part(world, 'music-school')?.description).toBe('Rents instruments')
    })
  }
})
