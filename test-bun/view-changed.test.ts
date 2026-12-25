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
  execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args], { cwd })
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
