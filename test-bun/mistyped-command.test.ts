import assert from 'node:assert/strict'
import { test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { initializeGroma } from '../src/initialize.ts'
import { readRelative, writeTree } from '../test/cli-helpers.ts'

const cli = path.resolve(import.meta.dir, '../src/cli.ts')

async function groma(cwd: string, ...args: string[]) {
  const child = Bun.spawn([process.execPath, cli, ...args], { cwd, stdout: 'pipe', stderr: 'pipe' })
  const [exitCode, stderr] = await Promise.all([child.exited, new Response(child.stderr).text()])
  return { exitCode, stderr }
}

test.concurrent('a mistyped top-level command names the closest command and changes nothing', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-mistyped-command-'))
  const outdated = '<!-- groma:start -->\n<!-- groma-instructions-version: 0.0.1 -->\nOld\n<!-- groma:end -->'
  try {
    await initializeGroma(root, { projectName: 'Shop', directory: 'groma' })
    await writeTree(root, { 'AGENTS.md': outdated })

    const typo = await groma(root, 'veiw')
    assert.equal(typo.exitCode, 1)
    assert.match(typo.stderr, /unknown command 'veiw'/)
    assert.match(typo.stderr, /Did you mean view\?/)
    // Swapping two neighbouring letters is one edit, so lint is closer to ilnt than init is.
    assert.match((await groma(root, 'ilnt')).stderr, /Did you mean lint\?/)
    const tooShort = await groma(root, 'e')
    assert.equal(tooShort.exitCode, 1)
    assert.doesNotMatch(tooShort.stderr, /Did you mean/)
    assert.equal(await readRelative(root, 'AGENTS.md'), outdated)

    // The bare launcher still runs, and its start refreshes the outdated block the typo left alone.
    const launcher = await groma(root, '--plain')
    assert.equal(launcher.exitCode, 0, launcher.stderr)
    assert.notEqual(await readRelative(root, 'AGENTS.md'), outdated)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('a command still rejects words it does not take', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-extra-words-'))
  try {
    const extraWords = await groma(root, 'view', 'one', 'two')
    assert.equal(extraWords.exitCode, 1)
    assert.match(extraWords.stderr, /too many arguments for 'view'/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
