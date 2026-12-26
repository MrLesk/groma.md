import { expect, test } from 'bun:test'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createScanObservation } from '@groma/scanner'
import { addThing } from '../src/add.ts'
import { loadArchitecture } from '../src/architecture-reader.ts'
import { loadAnnotatedArchitecture, reconcileScanObservations } from '../src/core.ts'
import type { StructuralResult } from '../src/curate.ts'
import { editArchitecture } from '../src/edit.ts'
import { storeDraft } from '../src/drafts/store.ts'
import { addFlow } from '../src/flow-authoring.ts'
import { requireGromaMapping } from '../src/okf-profile.ts'
import { addRelation } from '../src/relation.ts'
import type { AnnotatedArchitectureModel } from '../src/types.ts'
import { storeElement } from './helpers.ts'

/** One scanned project with two components, so a rename has children and siblings to keep. */
function observation() {
  return createScanObservation({
    scanner: { id: 'fixture', technology: 'fixture', engine: 'fixture', engineVersion: '1' },
    roots: [{ id: 'app', kind: 'project', name: 'Shop' }],
    files: [
      { file: 'src/a.ts', roots: ['app'], symbols: [] },
      { file: 'src/b.ts', roots: ['app'], symbols: [] },
    ],
    diagnostics: [],
  })
}

async function repository(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-rename-'))
  await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
  await cp(path.resolve(import.meta.dir, '../test/fixtures/curation/groma/systems/shop'), path.join(root, 'groma/systems/shop'), { recursive: true })
  await reconcileScanObservations(root, [observation()])
  return root
}

function element(model: AnnotatedArchitectureModel, id: string) {
  return model.elements.find(item => item.id === id)
}

async function documentOf(root: string, id: string): Promise<string | undefined> {
  const records = await loadArchitecture(root)
  return records.documents
    .find(item => requireGromaMapping(item.frontmatter, item.sourceFilename).id === id)
    ?.sourceFilename
}

test.concurrent('a renamed component keeps its Code at the new document, and later scans keep the new id', async () => {
  const root = await repository()
  try {
    const before = await loadAnnotatedArchitecture(root)
    const result = await editArchitecture(root, { id: 'a', newId: 'order-entry' }) as StructuralResult

    expect(result.id).toBe('order-entry')
    expect(result.replacements).toEqual([{ oldId: 'a', newId: 'order-entry' }])
    expect(result.created).toEqual([await documentOf(root, 'order-entry') ?? ''])
    expect(result.removed).toHaveLength(1)

    const after = await loadAnnotatedArchitecture(root)
    expect(element(after, 'a')).toBeUndefined()
    expect(element(after, 'order-entry')?.code).toEqual(element(before, 'a')!.code)

    const scans = [await reconcileScanObservations(root, [observation()]), await reconcileScanObservations(root, [observation()])]
    expect(scans.map(summary => summary.created)).toEqual([0, 0])
    expect((await loadAnnotatedArchitecture(root)).elements).toEqual(after.elements)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a renamed container takes its components to the new path and they name the new parent', async () => {
  const root = await repository()
  try {
    const before = await loadAnnotatedArchitecture(root)
    const container = before.elements.find(item => item.kind === 'container')!
    const components = before.elements.filter(item => item.parent === container.id).map(item => item.id)
    expect(components.length).toBeGreaterThan(1)

    await editArchitecture(root, { id: container.id, newId: 'storefront' })
    const after = await loadAnnotatedArchitecture(root)
    expect(after.elements.filter(item => item.parent === 'storefront').map(item => item.id)).toEqual(components)
    for (const component of components) {
      expect(await documentOf(root, component)).toContain('containers/storefront/')
    }
    expect((await reconcileScanObservations(root, [observation()])).created).toBe(0)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a concept-addressed relationship row and a flow step follow the rename', async () => {
  const root = await repository()
  try {
    await addThing(root, { thing: 'actor', name: 'Buyer', overview: 'Buys goods.' })
    await addRelation(root, { source: 'buyer', target: 'a', description: 'Places an order', technology: 'Browser' })
    await addRelation(root, { source: 'src/a.ts', target: 'src/b.ts', description: 'Reads stock', technology: 'Function call' })
    const link = async (id: string) => path.posix.relative('groma/flows', (await documentOf(root, id))!)
    await addFlow(root, 'Place an order', {
      overview: 'The buyer places an order.',
      steps: ['| From | To | Action |', '| --- | --- | --- |', `| [A](${await link('a')}) | [B](${await link('b')}) | Read stock |`].join('\n'),
    })

    await editArchitecture(root, { id: 'a', newId: 'order-entry' })
    const after = await loadAnnotatedArchitecture(root)
    expect(after.relationships.some(item => item.source === 'buyer' && item.target === 'order-entry')).toBe(true)
    expect(after.flows[0]?.steps.map(step => step.source)).toEqual(['order-entry'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

for (const { spelling, prefix, base } of [
  { spelling: 'a relative prefix', prefix: './', base: 'groma/actors' },
  { spelling: 'a path from the bundle root', prefix: '/', base: 'groma' },
]) {
  test.concurrent(`links follow the rename when they use ${spelling}`, async () => {
    const root = await repository()
    try {
      await addThing(root, { thing: 'actor', name: 'Buyer', overview: 'Buys goods.' })
      await addRelation(root, { source: 'buyer', target: 'a', description: 'Places an order', technology: 'Browser' })
      // The loader accepts either spelling and any link title; the stored row is written without the prefix
      // and with the element's id as the title.
      const record = path.join(root, (await documentOf(root, 'buyer'))!)
      const stored = await readFile(record, 'utf8')
      const target = (await documentOf(root, 'a'))!
      const link = path.posix.relative('groma/actors', target)
      await writeFile(record, stored.replace(`(${link} "a")`, `(${prefix}${path.posix.relative(base, target)} "The order entry")`))
      expect(await readFile(record, 'utf8')).toContain('"The order entry"')

      await editArchitecture(root, { id: 'a', newId: 'order-entry' })
      const after = await loadAnnotatedArchitecture(root)
      expect(after.relationships.some(item => item.source === 'buyer' && item.target === 'order-entry')).toBe(true)
      expect(await readFile(record, 'utf8')).toContain('"order-entry"')
    } finally { await rm(root, { recursive: true, force: true }) }
  })
}

/** Rewrites the buyer's rows to reference links; the definitions follow the table as the given text. */
async function referenceRows(root: string, definitions: (link: (id: string) => string) => string): Promise<void> {
  const record = path.join(root, (await documentOf(root, 'buyer'))!)
  const stored = await readFile(record, 'utf8')
  const documents = new Map([['a', (await documentOf(root, 'a'))!], ['b', (await documentOf(root, 'b'))!]])
  const link = (id: string) => path.posix.relative('groma/actors', documents.get(id)!)
  const rows = stored.replace(`(${link('a')} "a")`, '[a]').replace(`(${link('b')} "b")`, '[b]')
  if (rows.includes('"a"') || rows.includes('"b"')) throw new Error('the rows of a and b are not reference links')
  await writeFile(record, `${rows}\n${definitions(link)}\n`)
}

test.concurrent('indented and next-line reference definitions follow the rename, and the world still loads', async () => {
  const root = await repository()
  try {
    await addThing(root, { thing: 'actor', name: 'Buyer', overview: 'Buys goods.' })
    await addRelation(root, { source: 'buyer', target: 'a', description: 'Places an order', technology: 'Browser' })
    await addRelation(root, { source: 'buyer', target: 'b', description: 'Checks stock', technology: 'Browser' })
    // The reader accepts a definition indented by up to three spaces and a destination on the next line.
    await referenceRows(root, link => `   [a]: ${link('a')}\n[b]:\n  ${link('b')}`)
    expect((await loadAnnotatedArchitecture(root)).relationships.map(item => item.target).toSorted()).toEqual(['a', 'b'])

    await editArchitecture(root, { id: 'a', newId: 'order-entry' })
    await editArchitecture(root, { id: 'b', newId: 'stock' })
    const after = await loadAnnotatedArchitecture(root)
    expect(after.relationships.map(item => item.target).toSorted()).toEqual(['order-entry', 'stock'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a rename that would leave a link naming the old document is refused and writes nothing', async () => {
  const root = await repository()
  try {
    await addThing(root, { thing: 'actor', name: 'Buyer', overview: 'Buys goods.' })
    await addRelation(root, { source: 'buyer', target: 'a', description: 'Places an order', technology: 'Browser' })
    await addRelation(root, { source: 'buyer', target: 'b', description: 'Checks stock', technology: 'Browser' })
    // The reader resolves a definition inside a block quote; the rename does not repoint it.
    await referenceRows(root, link => `> [a]: ${link('a')}\n\n[b]: ${link('b')}`)
    const before = await loadAnnotatedArchitecture(root)

    await expect(editArchitecture(root, { id: 'a', newId: 'order-entry' })).rejects.toThrow('cannot change')
    expect(await loadAnnotatedArchitecture(root)).toEqual(before)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('an external system renames, and an actor and a flow are refused', async () => {
  const root = await repository()
  try {
    const external = await addThing(root, { thing: 'external', name: 'Vault', overview: 'Keeps the takings.' }) as string
    const actor = await addThing(root, { thing: 'actor', name: 'Buyer', overview: 'Buys goods.' }) as string
    const link = async (id: string) => path.posix.relative('groma/flows', (await documentOf(root, id))!)
    await addRelation(root, { source: 'src/a.ts', target: 'src/b.ts', description: 'Reads stock', technology: 'Function call' })
    const flow = await addFlow(root, 'Read stock', {
      overview: 'The entry reads stock.',
      steps: ['| From | To | Action |', '| --- | --- | --- |', `| [A](${await link('a')}) | [B](${await link('b')}) | Read stock |`].join('\n'),
    })

    await editArchitecture(root, { id: external, newId: 'takings-vault' })
    const after = await loadAnnotatedArchitecture(root)
    expect(after.elements.find(item => item.id === 'takings-vault')?.external).toBe(true)
    expect(await documentOf(root, 'takings-vault')).toBe('groma/externals/takings-vault.md')

    await expect(editArchitecture(root, { id: actor, newId: 'shopper' })).rejects.toThrow('--id renames')
    await expect(editArchitecture(root, { id: flow, newId: 'stock-read' })).rejects.toThrow('--id renames')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a taken or reserved id is refused and nothing is written', async () => {
  const root = await repository()
  try {
    const before = await loadAnnotatedArchitecture(root)
    await expect(editArchitecture(root, { id: 'a', newId: 'b' })).rejects.toThrow('already exists')
    await expect(editArchitecture(root, { id: 'a', newId: 'index' })).rejects.toThrow('is reserved')
    // The CLI reads this word as a relation address, so it could not reach an element named so.
    await expect(editArchitecture(root, { id: 'a', newId: 'Relation' })).rejects.toThrow('is reserved')
    await expect(editArchitecture(root, { id: 'a', newId: 'later', combine: ['b'] })).rejects.toThrow('separate edit')
    expect((await loadAnnotatedArchitecture(root)).elements).toEqual(before.elements)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('Unicode IDs survive authoring, parent references, flow links, and structural renaming', async () => {
  const root = await repository()
  try {
    const actor = await addThing(root, { thing: 'actor', name: 'Студент', overview: 'Starts a request.' })
    const external = await addThing(root, { thing: 'external', name: 'Склад', overview: 'Stores the result.' })
    const system = await storeElement(root, { kind: 'system', name: 'Система' })
    const container = await storeElement(root, { kind: 'container', name: '应用', parent: system })
    const component = await storeElement(root, { kind: 'component', name: 'परीक्षण', parent: container })
    const { id: draft } = await storeDraft(root, '---\ntitle: План\n---\n\n## Parts\n\n- [परीक्षण](परीक्षण): Handle the request.\n- [应用](应用)\n  - **Вход**\n')
    expect([actor, external, draft, system, container, component]).toEqual(['студент', 'склад', 'план', 'система', '应用', 'परीक्षण'])
    await addRelation(root, { source: actor, target: component, description: 'Starts processing', technology: 'Browser' })
    const link = async (id: string) => path.posix.relative('groma/flows', (await documentOf(root, id))!)
    const flow = await addFlow(root, 'Вход студента', {
      overview: 'The student starts processing.',
      steps: `| From | To | Action |\n| --- | --- | --- |\n| [Student](${await link(actor)}) | [Handler](${await link(component)}) | Start |`,
    })
    expect(flow).toBe('вход-студента')

    await editArchitecture(root, { id: component, newId: 'Обработка' })

    const after = await loadAnnotatedArchitecture(root)
    expect(element(after, 'обработка')).toMatchObject({ parent: container })
    expect(element(after, 'вход')).toMatchObject({ parent: container, origin: 'draft', draft })
    expect(after.drafts[0]?.parts).toContainEqual({ state: 'current', id: 'обработка', change: 'Handle the request.' })
    expect(element(after, container)?.parent).toBe(system)
    expect(after.flows.find(item => item.id === flow)?.steps).toEqual([
      expect.objectContaining({ source: actor, target: 'обработка' }),
    ])
    await expect(addThing(root, { thing: 'actor', name: 'СТУДЕНТ', overview: 'Same name.' })).rejects.toThrow('already exists')
  } finally { await rm(root, { recursive: true, force: true }) }
})
