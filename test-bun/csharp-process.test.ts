import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { parseCSharpSettings } from '../plugins/scanners/csharp/src/config.ts'
import { run } from '../plugins/scanners/csharp/src/process.ts'

test.concurrent('a worker that exits before reading a large input rejects the run', async () => {
  const worker = path.resolve(import.meta.dir, '../test/fixtures/csharp-process/exits-at-once.mjs')
  // Larger than a pipe buffer, so writing it outlives the worker.
  const input = 'x'.repeat(2 * 1024 * 1024)
  await expect(run(worker, [], { cwd: import.meta.dir, input })).rejects.toThrow('exited 3')
})

test.concurrent('C# settings leave timeoutSeconds unset by default and enforce an explicit timeoutSeconds', async () => {
  expect(parseCSharpSettings({}).timeoutSeconds).toBeUndefined()
  expect(parseCSharpSettings({ timeoutSeconds: 300 }).timeoutSeconds).toBe(300)
  expect(() => parseCSharpSettings({ timeoutSeconds: 0 })).toThrow('timeoutSeconds must be a positive integer')

  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-csharp-timeout-'))
  try {
    const slowWorker = path.join(root, 'slow.mjs')
    await writeFile(slowWorker, 'setInterval(() => {}, 1000)\n')
    await expect(run(slowWorker, [], { cwd: root, timeoutSeconds: 1 })).rejects.toThrow('C# command exceeded 1 seconds')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
