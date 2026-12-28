import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import path from 'node:path'

import { writes } from '../src/authoring.ts'
import { readRelative, writeTree } from '../test/cli-helpers.ts'
import { withFixture } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/plain-view')
const cli = path.resolve(import.meta.dir, '../src/cli.ts')

async function changed(root: string, ...args: string[]) {
  const child = Bun.spawn([process.execPath, cli, 'view', '--changed', ...args], {
    cwd: root, stdout: 'pipe', stderr: 'pipe',
  })
  const [code, out, error] = await Promise.all([
    child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
  ])
  return { code, out: out.trim(), error: error.trim() }
}

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args], { cwd, encoding: 'utf8' }).trim()
}

test.concurrent('view --changed groups source edits and record edits before unowned files without writing', async () => {
  await withFixture(fixture, async root => {
    const instructions = '<!-- groma:start -->\nOld instructions\n<!-- groma:end -->'
    await writeTree(root, {
      'AGENTS.md': instructions,
      '.gitignore': 'scratch/\n',
      'src/orders.ts': 'export const amount = 1\n',
      'src/routes/orders.ts': 'export {}\n',
    })
    git(root, 'init', '-q')
    git(root, 'add', '.')
    git(root, 'commit', '-qm', 'Initial map')

    const clean = await changed(root)
    expect(clean.code).toBe(0)
    expect(clean.out).toMatch(/no changes/i)
    expect(await readRelative(root, 'AGENTS.md')).toBe(instructions)

    const record = 'groma/systems/shop/containers/api/components/orders.md'
    const original = await readRelative(root, record)
    await writeTree(root, { [record]: original.replace('## Requirements\n', '## Requirements\n\nEvery item has a price.\n') })
    expect((await changed(root)).out).toMatch(/^modified +orders +Orders/m)

    await writeTree(root, { 'src/orders.ts': 'export const amount = 2\n' })
    git(root, 'add', 'src/orders.ts')
    git(root, 'rm', '-q', 'src/routes/orders.ts')
    await writes.edit(root, { id: 'stock', description: 'Reserves inventory' })
    await writeTree(root, { 'notes for review.md': 'Discuss', 'scratch/ignored.ts': 'ignored' })

    const result = await changed(root)
    expect(result.code, result.error).toBe(0)
    expect(result.out.match(/^modified +orders +Orders/gm)).toHaveLength(1)
    expect(result.out).toContain('modified  src/orders.ts')
    expect(result.out).toContain('removed  src/routes/orders.ts')
    expect(result.out).toMatch(/modified +stock +Stock.*Reserves inventory/)
    expect(result.out).toMatch(/stock[\s\S]+no owner: notes for review.md.*no enabled scanner/)
    expect(result.out).not.toContain('ignored.ts')
    expect((await changed(root, '--count')).out).toBe('3')

    const first = await changed(root, '--max-count', '1')
    expect(first.out).toContain('src/routes/orders.ts')
    expect(first.out).not.toContain('Reserves inventory')
    expect(first.out).toContain('--skip 1')

    git(root, 'commit', '-qm', 'Change orders')
    expect((await changed(root)).out).not.toContain('src/orders.ts')
    expect((await changed(root, 'HEAD^')).out).toBe(result.out)
  })
})

test.concurrent('view --changed compares two commits in order without consulting the working tree', async () => {
  await withFixture(fixture, async root => {
    await writeTree(root, { 'src/orders.ts': 'export const total = 1\n' })
    git(root, 'init', '-q')
    git(root, 'add', '.')
    git(root, 'commit', '-qm', 'Orders')
    const from = git(root, 'rev-parse', 'HEAD')

    git(root, 'rm', '-q', 'src/orders.ts')
    await writes.edit(root, { id: 'stock', description: 'Committed inventory' })
    await writeTree(root, { 'src/routes/orders.ts': 'export {}\n', 'notes.md': 'Review' })
    git(root, 'add', '.')
    git(root, 'commit', '-qm', 'Reorganize')
    const to = git(root, 'rev-parse', 'HEAD')
    await writes.edit(root, { id: 'stock', description: 'Local inventory' })
    await writeTree(root, { 'scratch.ts': 'untracked', 'src/orders.ts': 'local' })

    const forward = await changed(root, from, to)
    expect(forward.code, forward.error).toBe(0)
    expect(forward.out).toContain('removed  src/orders.ts')
    expect(forward.out).toContain('added  src/routes/orders.ts')
    expect(forward.out).toContain('Committed inventory')
    expect(forward.out).toContain('added  no owner: notes.md')
    expect(forward.out).not.toContain('scratch.ts')
    expect(forward.out).not.toContain('Local inventory')
    expect((await changed(root, from, to, '--count')).out).toBe('3')
    const reverse = await changed(root, to, from)
    expect(reverse.out).toContain('added  src/orders.ts')
    expect(reverse.out).toContain('removed  src/routes/orders.ts')
    expect((await changed(root, to, to, '--count')).out).toBe('0')

    const invalid = await changed(root, from, 'missing-end')
    expect(invalid.code).toBe(1)
    expect(invalid.error.split('\n')).toHaveLength(1)
    expect(invalid.error).toContain('missing-end')
  })
})

test.concurrent('view --changed prints one error for a missing repository or commit', async () => {
  await withFixture(fixture, async root => {
    const outside = await changed(root)
    expect(outside.code).toBe(1)
    expect(outside.error.split('\n')).toHaveLength(1)
    expect(outside.error).toMatch(/git repository/i)

    git(root, 'init', '-q')
    const unknown = await changed(root, 'missing-revision')
    expect(unknown.code).toBe(1)
    expect(unknown.error.split('\n')).toHaveLength(1)
    expect(unknown.error).toContain('missing-revision')
  })
})
