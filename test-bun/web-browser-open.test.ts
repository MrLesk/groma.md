import assert from 'node:assert/strict'
import { test } from 'bun:test'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { Subprocess } from 'bun'

import { readGromaConfig, writeGromaConfig } from '../src/config.ts'
import { initializeGroma } from '../src/initialize.ts'

const cli = path.resolve(import.meta.dir, '../src/cli.ts')
// Bun gives a child process a pseudo-terminal on macOS and Linux only.
const posixTest = test.skipIf(process.platform === 'win32')

interface Fixture {
  project: string
  /** The only folder on the PATH of the started command. */
  bin: string
  /** The file a stand-in opener appends the address it was given to. */
  opened: string
  /** Every command started in this fixture; the fixture stops those still running when the test ends. */
  started: Subprocess[]
}

/**
 * An initialized project and a PATH folder holding only stand-ins for the commands that open a browser, `open` on
 * macOS and `xdg-open` on Linux, so no test can reach a real browser. Each stand-in records its address and exits
 * with `openerExitCode`. Without an exit code the folder stays empty, as on a computer that has no opener.
 */
async function withFixture(openerExitCode: number | undefined, run: (fixture: Fixture) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-web-browser-'))
  const fixture: Fixture = {
    project: path.join(root, 'project'), bin: path.join(root, 'bin'), opened: path.join(root, 'opened.txt'), started: [],
  }
  try {
    await mkdir(fixture.project)
    await mkdir(fixture.bin)
    await initializeGroma(fixture.project, { projectName: 'Shop', directory: 'groma' })
    if (openerExitCode !== undefined) {
      const standIn = `#!/bin/sh\nprintf '%s\\n' "$1" >> '${fixture.opened}'\nexit ${openerExitCode}\n`
      for (const name of ['open', 'xdg-open']) await writeFile(path.join(fixture.bin, name), standIn, { mode: 0o755 })
    }
    await run(fixture)
  } finally {
    // A failed assertion skips the test's own stop, so no server outlives its test.
    for (const child of fixture.started) {
      child.kill()
      await child.exited
      child.terminal?.close()
    }
    await rm(root, { recursive: true, force: true })
  }
}

interface RunningWeb {
  /** The address the command printed. */
  url: string
  /** Stops the command as Ctrl-C does and returns its exit code. */
  stop(): Promise<number>
}

async function printedAddress(child: Subprocess, output: () => string): Promise<string> {
  while (true) {
    const match = /groma web at (\S+)/.exec(output())
    if (match) return match[1]
    if (child.exitCode !== null) throw new Error(`groma web ended before printing its address:\n${output()}`)
    await Bun.sleep(20)
  }
}

/** Waits for the startup to finish first: Ctrl-C during the startup ends the command before it closes the server. */
async function stopWhenStarted(child: Subprocess, url: string): Promise<number> {
  assert.equal((await fetch(`${url}/ready`)).status, 204)
  child.kill('SIGINT')
  return child.exited
}

/** `groma web` as a person starts it: standard input and output are a terminal. */
async function startInTerminal({ project, bin, started }: Fixture, ...options: string[]): Promise<RunningWeb> {
  const decoder = new TextDecoder()
  let output = ''
  const child = Bun.spawn([process.execPath, cli, 'web', '--port', '0', '--no-scan', ...options], {
    cwd: project,
    env: { ...process.env, PATH: bin },
    terminal: { data: (_terminal, data) => { output += decoder.decode(data, { stream: true }) } },
  })
  started.push(child)
  const url = await printedAddress(child, () => output)
  return { url, stop: () => stopWhenStarted(child, url) }
}

/** Backlog keeps the input pipe open for the life of its Architecture viewer. */
async function startAsBacklog({ project, bin, started }: Fixture, ...options: string[]) {
  const decoder = new TextDecoder()
  let output = ''
  const child = Bun.spawn([process.execPath, cli, 'web', '--port', '0', '--no-scan', ...options], {
    cwd: project,
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, PATH: bin, GROMA_WORK_STDIN: '1' },
  })
  started.push(child)
  void (async () => {
    for await (const chunk of child.stdout) output += decoder.decode(chunk, { stream: true })
  })()
  const url = await printedAddress(child, () => output)
  return { url, child, stop: () => stopWhenStarted(child, url) }
}

test.concurrent('groma web --loopback-only ignores a shared network webHost and leaves config.json unchanged', async () => {
  await withFixture(undefined, async fixture => {
    const config = await readGromaConfig(fixture.project)
    await writeGromaConfig(fixture.project, { ...config, webHost: '0.0.0.0' })
    const { url, stop } = await startAsBacklog(fixture, '--loopback-only')
    assert.equal(new URL(url).hostname, '127.0.0.1')
    assert.equal((await fetch(`${url}/ready`)).status, 204)
    await stop()
    assert.equal((await readGromaConfig(fixture.project)).webHost, '0.0.0.0')
  })
})

test.concurrent('the embedded map releases its port when Backlog disappears without a signal', async () => {
  await withFixture(undefined, async fixture => {
    const { url, child } = await startAsBacklog(fixture)
    assert.equal((await fetch(`${url}/ready`)).status, 204)
    const events = await fetch(`${url}/events`)
    assert.equal(events.status, 200)
    child.stdin.end()
    assert.equal(await Promise.race([child.exited, Bun.sleep(2000).then(() => 'still running')]), 0)
    await events.text()
    await assert.rejects(fetch(`${url}/ready`))
  })
})

// A stand-in records its address within milliseconds of the printed address, so two quiet seconds mean none ran.
const opensWithin = 10_000
const staysClosedFor = 2_000

/** What the stand-in openers recorded once a complete line is there, or '' when none ran within the time. */
async function openedWithin(opened: string, milliseconds: number): Promise<string> {
  for (let waited = 0; waited < milliseconds; waited += 20) {
    if (existsSync(opened)) {
      const recorded = await readFile(opened, 'utf8')
      if (recorded.endsWith('\n')) return recorded
    }
    await Bun.sleep(20)
  }
  return ''
}

posixTest.concurrent('groma web started from an interactive terminal opens the printed address in the browser', async () => {
  await withFixture(0, async fixture => {
    const web = await startInTerminal(fixture)
    assert.equal(await openedWithin(fixture.opened, opensWithin), `${web.url}\n`)
    assert.equal(await web.stop(), 0)
  })
})

posixTest.concurrent('groma web --no-open keeps the browser closed in an interactive terminal', async () => {
  await withFixture(0, async fixture => {
    const web = await startInTerminal(fixture, '--no-open')
    assert.equal(await openedWithin(fixture.opened, staysClosedFor), '')
    assert.equal(await web.stop(), 0)
  })
})

posixTest.concurrent('groma web started without an interactive terminal, as Backlog.md starts it, opens no browser', async () => {
  await withFixture(0, async fixture => {
    const web = await startAsBacklog(fixture)
    assert.equal(await openedWithin(fixture.opened, staysClosedFor), '')
    assert.equal(await web.stop(), 0)
  })
})

for (const [opener, openerExitCode] of [['fails', 1], ['is missing', undefined]] as const) {
  posixTest.concurrent(`groma web keeps running with its address printed when the browser opener ${opener}`, async () => {
    await withFixture(openerExitCode, async fixture => {
      const web = await startInTerminal(fixture)
      if (openerExitCode !== undefined) assert.equal(await openedWithin(fixture.opened, opensWithin), `${web.url}\n`)
      assert.equal((await fetch(web.url)).status, 200)
      assert.equal(await web.stop(), 0)
    })
  })
}
