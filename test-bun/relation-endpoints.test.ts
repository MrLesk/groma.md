import { expect, test } from 'bun:test'
import { cp, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { writes } from '../src/authoring.ts'
import { mountProjects } from './helpers.ts'

/** Its components entry and worker own src/entry.ts and src/worker.ts. */
const fixture = path.resolve(import.meta.dir, '../test/fixtures/flows')

const refusal = (write: Promise<unknown>): Promise<string> => write.then(() => '', (error: Error) => error.message)

test.concurrent('in one project, a relationship between components named by ID is refused with the files to use', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-relation-ends-'))
  try {
    await cp(fixture, root, { recursive: true })
    const message = await refusal(writes.add(root, { thing: 'relation', name: 'entry', relation: 'worker', description: 'Calls', technology: 'Function call' }))
    expect(message).toContain('src/entry.ts')
    expect(message).toContain('src/worker.ts')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('at a superproject root, the refusal lists the files as the root takes them, by project key', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-relation-ends-root-'))
  try {
    // The projects live under repos/, so a file's path on disk differs from the path the root accepts.
    for (const project of ['front', 'back']) await cp(fixture, path.join(root, 'repos', project), { recursive: true })
    await mountProjects(root, ['./repos/front', './repos/back'])
    const row = { thing: 'relation', name: 'front/src/entry.ts', relation: 'back/src/worker.ts', description: 'Hands over', technology: 'HTTPS' } as const
    const added = await refusal(writes.add(root, { ...row, name: 'front::entry' }))
    await writes.add(root, row)
    const edited = await refusal(writes.edit(root, { id: row.name, relation: row.relation, newSource: 'front::entry' }))
    const named = await refusal(writes.edit(root, { id: 'front::entry', relation: row.relation, description: 'Updated' }))
    for (const message of [added, edited, named]) {
      expect(message).toContain('front/src/entry.ts')
      expect(message).not.toContain('repos/')
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
