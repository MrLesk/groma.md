import { expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import { writeGromaConfig } from '../src/config.ts'

const repository = path.resolve(import.meta.dir, '..')

async function run(command: string[], cwd: string, env = process.env): Promise<void> {
  const child = Bun.spawn(command, { cwd, env, stdout: 'pipe', stderr: 'pipe' })
  const [code, output, error] = await Promise.all([
    child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
  ])
  expect(code, error || output).toBe(0)
}

/**
 * GitHub's Windows machines run a program of their own, provjobd.exe, that can still have groma.exe open just after
 * it ended, and Windows does not delete a folder with such a file in it. So a refused delete is tried again for a few
 * seconds. rm's `maxRetries` option cannot replace this loop: Bun accepts it but ignores it.
 */
async function removeOnceUnlocked(folder: string): Promise<void> {
  const deadline = performance.now() + 5000
  while (true) {
    try {
      return await rm(folder, { recursive: true, force: true })
    } catch (error) {
      if (performance.now() >= deadline) throw error
      await Bun.sleep(100)
    }
  }
}

test.concurrent('the standalone CLI loads a local scanner with its dependencies and the embedded guide', async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'groma-compiled-scanner-'))
  try {
    const root = path.join(temporary, 'project')
    const binary = path.join(temporary, process.platform === 'win32' ? 'groma.exe' : 'groma')
    await cp(path.join(repository, 'test/fixtures/flows'), root, { recursive: true })
    await run(['git', 'init', '--quiet'], root)
    const dependency = path.join(root, 'plugin/node_modules/scan-evidence')
    await mkdir(dependency, { recursive: true })
    await writeFile(path.join(dependency, 'package.json'), JSON.stringify({
      name: 'scan-evidence', version: '1.0.0', type: 'module', exports: './evidence.js',
    }))
    await writeFile(path.join(dependency, 'evidence.js'), `import 'node:vm'
    export default {
      schemaVersion: 1,
      scanner: { id: 'local', technology: 'fixture', engine: 'fixture', engineVersion: '1' },
      roots: [{ id: 'sample', kind: 'package', name: 'Sample', file: 'package.json' }],
      files: [{ file: 'probe.local', roots: ['sample'], symbols: [] }], diagnostics: [],
    }`)
    await writeFile(path.join(root, 'plugin/package.json'), JSON.stringify({
      name: 'local-scanner', version: '1.0.0', type: 'module',
      groma: { scanner: { id: 'local', entry: './scanner.js', include: ['*.local'] } },
    }))
    await writeFile(path.join(root, 'plugin/scanner.js'),
      "import evidence from 'scan-evidence'; export default { id: 'local', async scan() { return evidence } }")
    await writeFile(path.join(root, 'package.json'), '{ "name": "sample" }')
    await writeFile(path.join(root, 'probe.local'), 'source for the local scanner')
    await writeGromaConfig(root, { scanners: [{ id: 'local', source: './plugin', include: ['*.local'] }], workSources: [] })
    await run([process.execPath, 'scripts/build.ts'], repository, {
      ...process.env, GROMA_BUILD_OUTFILE: binary,
    })
    await run([binary, 'scan'], root)
    const world = await loadAnnotatedArchitecture(root)
    expect(world.elements.some(element => element.code?.some(code => code.file === 'probe.local'))).toBe(true)
    await run([binary, 'agent-instructions'], root)
    const exported = path.join(temporary, 'export')
    await run([binary, 'export', exported], root)
    expect((await readFile(path.join(exported, 'render.js'))).length).toBeGreaterThan(0)
    expect((await readFile(path.join(exported, 'cover-light.png'))).subarray(0, 8))
      .toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  } finally {
    await removeOnceUnlocked(temporary)
  }
}, 60000)
