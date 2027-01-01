import { expect, test } from 'bun:test'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import { mountProjects } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/flows')

/**
 * The outer root mounts commerce and identity; commerce has no bundle of its own and mounts front and back. The outer
 * root and every project are copies of the flows fixture, so each declares the actor requester.
 */
async function withNestedSuperproject(run: (root: string, commerce: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-nested-superproject-writes-'))
  try {
    await cp(fixture, root, { recursive: true })
    for (const project of ['commerce/front', 'commerce/back', 'identity']) {
      await cp(fixture, path.join(root, project), { recursive: true })
    }
    const commerce = path.join(root, 'commerce')
    await mountProjects(commerce, ['./front', './back'])
    await mountProjects(root, ['./commerce', './identity'])
    await run(root, commerce)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const handOver = {
  thing: 'relation', name: 'front/src/entry.ts', relation: 'back/src/worker.ts', description: 'Hands over work', technology: 'HTTPS',
} as const

test.concurrent('edits on the outer map keep a nested superproject\'s rows on its own map', async () => {
  await withNestedSuperproject(async (root, commerce) => {
    await writes.add(commerce, handOver)
    await writes.add(commerce, { thing: 'relation', name: 'requester', relation: 'back/src/worker.ts', description: 'Asks', technology: 'HTTPS' })
    const commerceRows = path.join(commerce, 'groma/relationships.md')

    // The outer root's requester document comes first on the combined map, but commerce does not mount the outer root.
    await writes.edit(root, { id: 'requester', relation: 'back/src/worker.ts', description: 'Asks again' })
    const asks = (await loadAnnotatedArchitecture(commerce)).relationships
      .find(relationship => relationship.source === 'requester' && relationship.target === 'back::worker')
    expect(asks?.description).toBe('Asks again')

    const before = await readFile(commerceRows, 'utf8')
    const repoint = (newTarget: string) => writes.edit(root, { id: handOver.name, relation: handOver.relation, newTarget })
    await expect(repoint('identity/src/worker.ts')).rejects.toThrow('groma add relation front/src/entry.ts identity/src/worker.ts')
    await expect(repoint('back/src/missing.ts')).rejects.toThrow('unknown target "back/src/missing.ts"')
    expect(await readFile(commerceRows, 'utf8')).toBe(before)

    // A flow that steps over the row keeps it, before any advice to move the row.
    const steps = '| From | To | Action |\n| --- | --- | --- |\n| [Entry](front::entry) | [Worker](back::worker) | Hands over |'
    await writes.add(commerce, { thing: 'flow', name: 'Hand over', overview: 'Hands work over.', steps })
    await expect(repoint('identity/src/worker.ts')).rejects.toThrow('cannot change relationship: used by flows commerce::hand-over')
  })
})

test.concurrent('a row of a nested superproject that an edit would move off its map is removed by the command the refusal names', async () => {
  await withNestedSuperproject(async (root, commerce) => {
    // Only a row onto a virtual component can be removed while both of its ends exist.
    await writes.add(path.join(commerce, 'back'), { thing: 'component', name: 'Approval', parent: 'api', overview: 'A person approves.' })
    const asks = { name: 'front/src/worker.ts', relation: 'back::approval' }
    await writes.add(commerce, { thing: 'relation', ...asks, description: 'Asks for approval', technology: 'Form' })
    // The outer root also takes each file behind the key of the superproject that mounts it; commerce does not.
    for (const typed of ['', 'commerce/']) {
      const repoint = writes.edit(root, { id: typed + asks.name, relation: asks.relation, newTarget: 'identity/src/entry.ts' })
      await expect(repoint).rejects.toThrow('groma remove relation front/src/worker.ts back::approval')
    }
    await writes.remove(root, { id: asks.name, relation: asks.relation })
    expect(await readFile(path.join(commerce, 'groma/relationships.md'), 'utf8')).not.toContain('Asks for approval')
  })
})

test.concurrent('an edit on the outer map changes the authored copy of a row that it shows over a derived copy', async () => {
  await withNestedSuperproject(async (root, commerce) => {
    await writes.add(commerce, handOver)
    // Only a hand edit files a row under Derived relationships in a superproject's relationships.md.
    await writes.add(root, handOver)
    const outerRows = path.join(root, 'groma/relationships.md')
    await writeFile(outerRows, (await readFile(outerRows, 'utf8')).replace('## Relationships', '## Derived relationships'))

    await writes.edit(root, { id: handOver.name, relation: handOver.relation, description: 'Hands over paid work' })
    expect(await readFile(path.join(commerce, 'groma/relationships.md'), 'utf8')).toContain('Hands over paid work')
    expect(await readFile(outerRows, 'utf8')).not.toContain('Hands over paid work')
  })
})

test.concurrent('a nested flow keeps its row when the outer map repoints it, though the outer root stores a derived copy', async () => {
  await withNestedSuperproject(async (root, commerce) => {
    await writes.add(path.join(commerce, 'back'), { thing: 'component', name: 'Approval', parent: 'api', overview: 'A person approves.' })
    await writes.add(commerce, handOver)
    await writes.add(root, handOver)
    const outerRows = path.join(root, 'groma/relationships.md')
    await writeFile(outerRows, (await readFile(outerRows, 'utf8')).replace('## Relationships', '## Derived relationships'))
    const steps = '| From | To | Action |\n| --- | --- | --- |\n| [Entry](front::entry) | [Worker](back::worker) | Hands over |'
    await writes.add(commerce, { thing: 'flow', name: 'Hand over', overview: 'Hands work over.', steps })
    const commerceRows = path.join(commerce, 'groma/relationships.md')
    const before = await readFile(commerceRows, 'utf8')

    await expect(writes.edit(root, { id: handOver.name, relation: handOver.relation, newTarget: 'back::approval' }))
      .rejects.toThrow('cannot change relationship: used by flows commerce::hand-over')
    expect(await readFile(commerceRows, 'utf8')).toBe(before)

    await writes.edit(root, { id: handOver.name, relation: handOver.relation, description: 'Hands over paid work' })
    expect(await readFile(commerceRows, 'utf8')).toContain('Hands over paid work')
  })
})
