import { expect, spyOn, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ScannerPlugin } from '@groma/scanner'
import { API, Program } from 'typescript/async'

import { buildPackage } from '../plugins/scanners/typescript/build.ts'
import manifest from '../plugins/scanners/typescript/package.json'
import typescript from '../plugins/scanners/typescript/src/index.ts'
import { buildImportGraph } from '../plugins/scanners/typescript/src/graph.ts'
import { scanTypeScriptSource } from '../plugins/scanners/typescript/src/scan.ts'
import { scannerFiles } from '../src/scanner/modules/selection.ts'

/** A monorepo as a fresh checkout has it: no node_modules and no build output. */
async function monorepo(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-ts-workspace-'))
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true })
    await writeFile(path.join(root, file), text)
  }
  expect(await Bun.spawn(['git', 'init', '--quiet'], { cwd: root }).exited).toBe(0)
  return root
}

/** The files Groma hands the TypeScript scanner with its package defaults. */
const typescriptFiles = (root: string) => scannerFiles(root, manifest.groma.scanner)

const json = (value: unknown) => JSON.stringify(value)
const built = json({ compilerOptions: { outDir: 'dist', rootDir: 'src', module: 'ESNext', moduleResolution: 'Bundler' }, include: ['src'] })

test.concurrent('a bare import of a repository package resolves to its source through built exports, subpaths and source exports', async () => {
  const root = await monorepo({
    'packages/api/package.json': json({ name: '@acme/api', exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } } }),
    'packages/api/tsconfig.json': built,
    'packages/api/src/index.ts': 'export function listPosts(): string[] { return [] }\n',
    // A condition whose target names no file gives way to the next, as TypeScript resolves them.
    'packages/ui/package.json': json({ name: '@acme/ui', exports: { './*': { types: './dist/*.d.ts', default: './src/*.ts' } } }),
    'packages/ui/src/button.ts': "export function button(): string { return 'button' }\n",
    // A manifest that is not JSON names no package.
    'templates/starter/package.json': '{ "name": "{{name}}", }',
    // Built output no config maps back to source, and a name two packages share: nothing is guessed.
    'packages/legacy/package.json': json({ name: '@acme/legacy', main: './dist/index.js' }),
    'packages/legacy/src/index.ts': "export function legacy(): string { return 'legacy' }\n",
    'packages/one/package.json': json({ name: '@acme/twin', exports: './src/index.ts' }),
    'packages/one/src/index.ts': "export function twin(): string { return 'one' }\n",
    'packages/two/package.json': json({ name: '@acme/twin', exports: './src/index.ts' }),
    'packages/two/src/index.ts': "export function twin(): string { return 'two' }\n",
    'apps/web/tsconfig.json': json({ compilerOptions: { module: 'ESNext', moduleResolution: 'Bundler' }, include: ['src'] }),
    'apps/web/src/page.ts': [
      "import { listPosts } from '@acme/api'",
      "import { button } from '@acme/ui/button'",
      "import { legacy } from '@acme/legacy'",
      "import { twin } from '@acme/twin'",
      'export function page(): string[] { return [...listPosts(), button(), legacy(), twin()] }',
    ].join('\n'),
  })
  try {
    const graph = await buildImportGraph(root, await typescriptFiles(root))
    expect(graph.files.find(node => node.file === 'apps/web/src/page.ts')?.imports.sort())
      .toEqual(['packages/api/src/index.ts', 'packages/ui/src/button.ts'])
    const files = new Map(graph.operations.map(operation => [operation.id, operation.file]))
    const targets = graph.invocations.filter(call => files.get(call.source) === 'apps/web/src/page.ts')
      .flatMap(call => call.targets.map(target => files.get(target)))
    expect(targets.sort()).toEqual(['packages/api/src/index.ts', 'packages/ui/src/button.ts'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a package file reads its imports with its own config, not the aliases of an app that imports it', async () => {
  const aliased = (options: object) => json({ compilerOptions: { module: 'ESNext', moduleResolution: 'Bundler', paths: { 'src/*': ['./src/*'] }, ...options }, include: ['src'] })
  const root = await monorepo({
    'packages/sdk/package.json': json({ name: '@acme/sdk', exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } } }),
    'packages/sdk/tsconfig.json': aliased({ outDir: 'dist', rootDir: 'src' }),
    'packages/sdk/src/index.ts': "export * from 'src/types.js'\n",
    'packages/sdk/src/types.ts': 'export interface Asset { id: string }\n',
    'server/tsconfig.json': aliased({}),
    'server/src/types.ts': 'export interface Job { name: string }\n',
    'server/src/main.ts': "import type { Asset } from '@acme/sdk'\nexport function main(asset: Asset): string { return asset.id }\n",
  })
  try {
    const graph = await buildImportGraph(root, await typescriptFiles(root))
    const imports = (file: string) => graph.files.find(node => node.file === file)?.imports
    expect(imports('server/src/main.ts')).toEqual(['packages/sdk/src/index.ts'])
    expect(imports('packages/sdk/src/index.ts')).toEqual(['packages/sdk/src/types.ts'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('the scan reads no source, config or manifest its exclusions name, and reads a test a later pattern restores', async () => {
  const root = await monorepo({
    'packages/api/package.json': json({ name: '@acme/api', exports: './src/index.ts' }),
    'packages/api/src/index.ts': 'export function listPosts(): string[] { return [] }\n',
    // Build output: read, the copied manifest makes the package name ambiguous and the config fails the scan.
    'packages/api/dist/package.json': json({ name: '@acme/api', exports: './index.js' }),
    'packages/api/dist/tsconfig.json': '{ invalid',
    'apps/web/src/page.ts': "import { listPosts } from '@acme/api'\nexport const page = listPosts()\n",
    'apps/web/src/page.test.ts': "import { page } from './page'\nexport const checked = page\n",
    'apps/web/src/page.spec.ts': "import { page } from './page'\nexport const specified = page\n",
  })
  try {
    const restored = { include: manifest.groma.scanner.include, exclude: [...manifest.groma.scanner.exclude, '!page.test.ts'] }
    const scan = (await typescript.scan(root, {}, await scannerFiles(root, restored)))!
    expect(scan.files.map(file => file.file)).toEqual(['apps/web/src/page.test.ts', 'apps/web/src/page.ts', 'packages/api/src/index.ts'])
    const files = new Map(scan.operations!.map(operation => [operation.id, operation.file]))
    expect(scan.invocations!.flatMap(call => call.targets.map(target => files.get(target)))).toEqual(['packages/api/src/index.ts'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a package bin and a script that run build output become entries on their source files', async () => {
  const root = await monorepo({
    'packages/cli/package.json': json({ name: '@acme/cli', bin: { acme: './dist/cli.js' }, scripts: { start: 'node dist/main.js' } }),
    'packages/cli/tsconfig.json': built,
    'packages/cli/src/cli.ts': "import { run } from './run'\nrun()\n",
    'packages/cli/src/main.ts': "import { run } from './run'\nrun()\n",
    'packages/cli/src/run.ts': 'export function run(): void {}\n',
  })
  try {
    const scan = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    expect(scan.entryPoints?.map(entry => entry.file).sort()).toEqual(['packages/cli/src/cli.ts', 'packages/cli/src/main.ts'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('each project\'s compiler program is released before the next project is compiled', async () => {
  const root = await monorepo({
    'packages/api/tsconfig.json': built,
    'packages/api/src/index.ts': 'export function listPosts(): string[] { return [] }\n',
    'packages/web/tsconfig.json': built,
    'packages/web/src/page.ts': "export function page(): string { return 'page' }\n",
  })
  // Only this repository's programs count: other tests compile their own at the same time.
  const ofThisRepository = (files: readonly unknown[]) => JSON.stringify(files).includes(path.basename(root))
  const programs = new Set<Program>()
  const life = { programs: 0, alive: 0, mostAliveAtOnce: 0 }
  const createProgram = API.prototype.createProgram
  const dispose = Program.prototype.dispose
  const created = spyOn(API.prototype, 'createProgram').mockImplementation(async function (this: API, ...input) {
    const program = await createProgram.apply(this, input)
    if (ofThisRepository(input[0])) {
      programs.add(program)
      life.programs++
      life.alive++
      life.mostAliveAtOnce = Math.max(life.mostAliveAtOnce, life.alive)
    }
    return program
  })
  const released = spyOn(Program.prototype, 'dispose').mockImplementation(function (this: Program) {
    if (programs.delete(this)) life.alive--
    return dispose.call(this)
  })
  try {
    await scanTypeScriptSource(root, await typescriptFiles(root))
    expect(life).toEqual({ programs: 2, alive: 0, mostAliveAtOnce: 1 })
  } finally {
    created.mockRestore()
    released.mockRestore()
    await rm(root, { recursive: true, force: true })
  }
})

test('packaged TypeScript scanner bundles standard library declarations and scans @types/bun imports (#251)', async () => {
  const packaged = await mkdtemp(path.join(os.tmpdir(), 'groma-ts-pkg-'))
  const root = await monorepo({
    'package.json': json({ name: 'bun-repro' }),
    'tsconfig.json': json({
      compilerOptions: { strict: true, module: 'ESNext', moduleResolution: 'Bundler', types: [] },
      include: ['src'],
    }),
    'src/a.ts': "import type { ServerWebSocket } from 'bun'\nexport const handle = (ws: ServerWebSocket<number>) => ws\n",
  })
  try {
    const repoModules = path.resolve(import.meta.dir, '../node_modules')
    await mkdir(path.join(root, 'node_modules/@types'), { recursive: true })
    await symlink(path.join(repoModules, '@types/bun'), path.join(root, 'node_modules/@types/bun'))
    if (existsSync(path.join(repoModules, 'bun-types'))) {
      await symlink(path.join(repoModules, 'bun-types'), path.join(root, 'node_modules/bun-types'))
    }
    await buildPackage(packaged)
    const distDir = path.join(packaged, 'dist', `${process.platform}-${process.arch}`)
    expect(existsSync(path.join(distDir, 'lib.es5.d.ts'))).toBe(true)
    expect(existsSync(path.join(distDir, 'lib.esnext.d.ts'))).toBe(true)

    const builtScanner = (await import(pathToFileURL(path.join(packaged, 'src/index.js')).href)).default as ScannerPlugin
    const breadcrumbs: string[] = []
    const observation = await builtScanner.scan(root, {}, await typescriptFiles(root), {
      reportProgress: detail => breadcrumbs.push(detail),
    })
    expect(observation?.files.map(file => file.file)).toEqual(['src/a.ts'])
    expect(breadcrumbs).toEqual(['tsconfig.json'])
  } finally {
    await rm(packaged, { recursive: true, force: true })
    await rm(root, { recursive: true, force: true })
  }
})

test('compiler errors skip hanging program.dispose() and wedged disposals respawn the worker for later projects', async () => {
  const fastConfig = json({ compilerOptions: { noLib: true, types: [], module: 'ESNext', moduleResolution: 'Bundler' }, include: ['src'] })
  const root = await monorepo({
    'packages/first/tsconfig.json': fastConfig,
    'packages/first/src/index.ts': 'export function first(): number { return 1 }\n',
    'packages/second/tsconfig.json': fastConfig,
    'packages/second/src/index.ts': 'export function second(): number { return 2 }\n',
  })
  const marker = path.basename(root)
  const originalGetSourceFile = Program.prototype.getSourceFile
  const originalDispose = Program.prototype.dispose
  const taintedPrograms = new WeakSet<Program>()
  let failNext = true
  let hangNextDispose = false

  const getSourceSpy = spyOn(Program.prototype, 'getSourceFile').mockImplementation(async function (this: Program, file: string) {
    if (file.includes(marker)) {
      if (failNext) {
        taintedPrograms.add(this)
        throw new Error('panic: simulated tsgo checker failure')
      }
      if (hangNextDispose && file.includes('packages/first')) {
        taintedPrograms.add(this)
      }
    }
    return originalGetSourceFile.call(this, file)
  })
  const disposeSpy = spyOn(Program.prototype, 'dispose').mockImplementation(function (this: Program) {
    if (taintedPrograms.has(this)) return new Promise<void>(() => {})
    return originalDispose.call(this)
  })

  try {
    const files = await typescriptFiles(root)
    await expect(scanTypeScriptSource(root, files)).rejects.toThrow('panic: simulated tsgo checker failure')

    failNext = false
    hangNextDispose = true
    const breadcrumbs: string[] = []
    const observation = await scanTypeScriptSource(root, files, {
      reportProgress: detail => breadcrumbs.push(detail),
    })
    expect(observation?.files.map(file => file.file).sort()).toEqual([
      'packages/first/src/index.ts',
      'packages/second/src/index.ts',
    ])
    expect(breadcrumbs.sort()).toEqual(['packages/first/tsconfig.json', 'packages/second/tsconfig.json'])
  } finally {
    getSourceSpy.mockRestore()
    disposeSpy.mockRestore()
    await rm(root, { recursive: true, force: true })
  }
})
