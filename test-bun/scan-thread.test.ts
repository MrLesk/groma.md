import { expect, spyOn, test } from 'bun:test'
import { existsSync, writeFileSync } from 'node:fs'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { writeGromaConfig } from '../src/config.ts'
import { loadScannerRegistry } from '../src/scanner/registry.ts'

/** Runs `check` in a project with one file to scan and one scanner of its own, whose scan has the given body. */
async function withScanner(scan: string, check: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-scan-thread-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    expect(await Bun.spawn(['git', 'init', '--quiet', root]).exited).toBe(0)
    await writeFile(path.join(root, 'source.fixture'), '')
    await mkdir(path.join(root, 'plugin'))
    await writeFile(path.join(root, 'plugin/package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0', type: 'module',
      groma: { scanner: { id: 'fixture', entry: './index.js', include: ['*.fixture'] } } }))
    await writeFile(path.join(root, 'plugin/index.js'), `import { existsSync, writeFileSync } from 'node:fs'
      export default { id: 'fixture', async scan(root, settings, files, { signal, reportProgress }) { ${scan} } }`)
    await writeGromaConfig(root, { scanners: [{ id: 'fixture', source: './plugin', include: ['*.fixture'] }], workSources: [] })
    await check(root)
  } finally { await rm(root, { recursive: true, force: true }) }
}

test.concurrent('the host keeps answering while a scanner computes without a break', () => withScanner(`
  reportProgress('computing')
  const end = Date.now() + 10_000
  while (!existsSync(root + '/answer')) if (Date.now() > end) throw new Error('The host did not answer.')
`, async root => {
  const registry = await loadScannerRegistry(root)
  const { failures } = await registry.collectObservations(root, undefined, event => {
    // A viewer answers a key in a later turn of its event loop, not while it is told about progress.
    if (event.type === 'progress') setTimeout(() => writeFileSync(path.join(root, 'answer'), ''))
  })
  expect(failures).toEqual([])
}))

test.concurrent('the host prints what a scanner prints, because an open terminal map keeps only that off the screen', () => withScanner(`
  console.warn('Plugin %s is missing.', 'pug')
`, async root => {
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    const registry = await loadScannerRegistry(root)
    await registry.collectObservations(root)
    expect(warn.mock.calls).toEqual([['Plugin pug is missing.']])
  } finally { warn.mockRestore() }
}))

test.concurrent('a scanner learns that its scan is stopped and can end what it started', () => withScanner(`
  await new Promise(resolve => {
    signal.addEventListener('abort', resolve)
    reportProgress('waiting')
  })
  writeFileSync(root + '/ended', '')
`, async root => {
  const registry = await loadScannerRegistry(root)
  const host = new AbortController()
  await registry.collectObservations(root, undefined, event => {
    if (event.type === 'progress') host.abort()
  }, host.signal)
  expect(existsSync(path.join(root, 'ended'))).toBe(true)
}))
