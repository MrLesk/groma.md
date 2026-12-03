import { expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createScanObservation } from '@groma/scanner'
import { scanReact } from '../plugins/scanners/react/src/scan.ts'
import { scanTypeScriptSource } from '../plugins/scanners/typescript/src/scan.ts'
import { loadAnnotatedArchitecture, reconcileScanObservations } from '../src/core.ts'
import { createScannerRegistry } from '../src/scanner/registry.ts'
import { scannerFiles } from '../src/scanner/modules/selection.ts'

/** The files a scanner's package defaults hand it in a repository. */
async function defaultFiles(root: string, scanner: string): Promise<string[]> {
  const manifest = JSON.parse(await readFile(path.resolve(import.meta.dir, `../plugins/scanners/${scanner}/package.json`), 'utf8'))
  return scannerFiles(root, manifest.groma.scanner)
}
import javascript from '../plugins/scanners/javascript/src/index.ts'
import php from '../plugins/scanners/php/src/index.ts'
import vue from '../plugins/scanners/vue/src/index.ts'
import angular from '../plugins/scanners/angular/src/index.ts'
import { buildPackage as buildAngular } from '../plugins/scanners/angular/build.ts'

const examples = [
  { scanner: javascript, entry: 'main.js', member: 'helper.js', files: {
    'package.json': JSON.stringify({ bin: { command: 'main.js' } }),
    'main.js': "import { run } from './helper.js'; run();",
    'helper.js': 'export function run() {}',
  } },
  { scanner: php, entry: 'main.php', member: 'helper.php', files: {
    'composer.json': JSON.stringify({ bin: ['main.php'] }),
    'main.php': "<?php require __DIR__.'/helper.php'; require __DIR__.'/library/shared.php'; run();",
    'helper.php': '<?php function run() {}',
    'library/composer.json': JSON.stringify({ name: 'example/library' }),
    'library/shared.php': '<?php function shared() {}',
  } },
  { scanner: vue, entry: 'main.ts', member: 'App.vue', files: {
    'package.json': JSON.stringify({ name: 'browser', dependencies: { vue: '3.0.0' } }),
    'tsconfig.json': JSON.stringify({ compilerOptions: { moduleResolution: 'Bundler', module: 'ESNext' }, include: ['*.ts', '*.vue'] }),
    'index.html': '<script type="module" src="/main.ts"></script>',
    'main.ts': "import App from './App.vue'; console.log(App);",
    'App.vue': '<script setup lang="ts">const title = "App";</script><template><main>{{title}}</main></template>',
  } },
  { scanner: angular, build: buildAngular, entry: 'main.ts', member: 'view.ts', files: {
    'package.json': JSON.stringify({ name: 'browser', dependencies: { '@angular/core': '20.0.0' } }),
    'tsconfig.json': JSON.stringify({ compilerOptions: { moduleResolution: 'Bundler', module: 'ESNext' }, include: ['*.ts'] }),
    'angular.json': JSON.stringify({ projects: { browser: { architect: { build: { options: { browser: 'main.ts' } } } } } }),
    'main.ts': "import { view } from './view'; view();",
    'view.ts': 'export function view() {}',
  } },
]

for (const example of examples) test.concurrent(`${example.scanner.id} reports declared execution and its local source inputs`, async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'groma-declared-entry-'))
  const root = path.join(directory, 'project')
  try {
    for (const [file, source] of Object.entries(example.files)) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true })
      await writeFile(path.join(root, file), source!)
    }
    expect(await Bun.spawn(['git', 'init', '--quiet'], { cwd: root }).exited).toBe(0)
    const artifact = path.join(directory, 'scanner')
    if (example.build) await example.build(artifact)
    const scanner = example.build ? (await import(path.join(artifact, 'dist/index.js'))).default : example.scanner
    const scan = (await scanner.scan(root, {}, await defaultFiles(root, example.scanner.id)))!
    expect(scan.entryPoints).toHaveLength(1)
    expect(scan.entryPoints![0]!.file).toBe(example.entry)
    expect(scan.entryPoints![0]!.files).toContain(example.member)
    if (example.scanner.id === 'php') expect(scan.entryPoints![0]!.files).not.toContain('library/shared.php')
  } finally { await rm(directory, { recursive: true, force: true }) }
})

for (const [scanner, entry] of [
  ['typescript', 'entrypoints/background.ts'],
  ['typescript', 'entrypoints/background/index.ts'],
  ['javascript', 'entrypoints/background.js'],
  ['javascript', 'entrypoints/background/index.js'],
] as const) {
  test.concurrent(`${scanner} declares ${entry} as a WXT background execution entry`, async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'groma-wxt-entry-'))
    try {
      await writeFile(path.join(root, 'package.json'), JSON.stringify({
        name: 'browser-extension',
        devDependencies: { typescript: '6.0.3', wxt: '0.21.4' },
      }))
      await writeFile(path.join(root, 'tsconfig.json'), JSON.stringify({
        compilerOptions: { module: 'ESNext', moduleResolution: 'Bundler' },
        include: ['**/*.ts'],
      }))
      await mkdir(path.join(root, path.dirname(entry)), { recursive: true })
      await mkdir(path.join(root, 'src'), { recursive: true })
      const runtimeImport = entry.includes('/index.') ? '../../src/runtime' : '../src/runtime'
      const extension = path.extname(entry)
      await writeFile(path.join(root, entry), `import '${runtimeImport}'\n`)
      await writeFile(path.join(root, `src/runtime${extension}`), "import './worker';\n")
      await writeFile(path.join(root, `src/worker${extension}`), 'export const worker = true\n')
      await writeFile(path.join(root, `entrypoints/options${extension}`), 'export const options = true\n')
      expect(await Bun.spawn(['git', 'init', '--quiet'], { cwd: root }).exited).toBe(0)

      const files = await defaultFiles(root, scanner)
      const scan = scanner === 'typescript' ? (await scanTypeScriptSource(root, files))! : (await javascript.scan(root, {}, files))!
      const declared = scan.entryPoints?.filter(item => item.declaration === 'package.json')
      expect(declared).toEqual([{
        declaration: 'package.json',
        name: 'Background',
        file: entry,
        files: [entry, `src/runtime${extension}`, `src/worker${extension}`],
      }])
    } finally { await rm(root, { recursive: true, force: true }) }
  })
}

test.concurrent('WXT evidence requires both the package dependency and a conventional background source', async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'groma-wxt-absent-'))
  try {
    for (const [name, manifest, source] of [
      ['not-wxt', { name: 'not-wxt', devDependencies: { typescript: '6.0.3' } }, true],
      ['no-background', { name: 'no-background', devDependencies: { typescript: '6.0.3', wxt: '0.21.4' } }, false],
    ] as const) {
      const root = path.join(temporary, name)
      await mkdir(path.join(root, 'entrypoints'), { recursive: true })
      await writeFile(path.join(root, 'package.json'), JSON.stringify(manifest))
      await writeFile(path.join(root, 'tsconfig.json'), JSON.stringify({ include: ['**/*.ts'] }))
      await writeFile(path.join(root, source ? 'entrypoints/background.ts' : 'entrypoints/options.ts'), 'export const entry = true\n')
      expect(await Bun.spawn(['git', 'init', '--quiet'], { cwd: root }).exited).toBe(0)
      const scan = (await scanTypeScriptSource(root, await defaultFiles(root, 'typescript')))!
      expect(scan.entryPoints).toEqual([])
    }
  } finally { await rm(temporary, { recursive: true, force: true }) }
})

test.concurrent('a WXT background entry establishes a container without claiming unrelated entry code', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-wxt-container-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    await mkdir(path.join(root, 'entrypoints'), { recursive: true })
    await mkdir(path.join(root, 'src'), { recursive: true })
    await writeFile(path.join(root, 'package.json'), JSON.stringify({
      name: 'browser-extension',
      devDependencies: { typescript: '6.0.3', wxt: '0.21.4' },
    }))
    await writeFile(path.join(root, 'tsconfig.json'), JSON.stringify({ include: ['**/*.ts'] }))
    await writeFile(path.join(root, 'entrypoints/background.ts'), "import '../src/runtime';\n")
    await writeFile(path.join(root, 'src/runtime.ts'), 'export const runtime = true\n')
    await writeFile(path.join(root, 'entrypoints/options.ts'), 'export const options = true\n')
    expect(await Bun.spawn(['git', 'init', '--quiet'], { cwd: root }).exited).toBe(0)

    const scan = (await scanTypeScriptSource(root, await defaultFiles(root, 'typescript')))!
    await reconcileScanObservations(root, [scan])
    const model = await loadAnnotatedArchitecture(root)
    const owner = (file: string) => model.elements.find(element => element.code.some(reference => reference.file === file))!
    const container = model.elements.find(element => element.id === owner('entrypoints/background.ts').parent)
    expect(container).toMatchObject({ kind: 'container', title: 'Background' })
    expect(owner('src/runtime.ts').parent).toBe(container!.id)
    expect(model.elements.find(element => element.id === owner('entrypoints/options.ts').parent)?.kind).toBe('system')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('each literal command in a package script, and each page script, reports its own JavaScript entry', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-js-chained-entries-'))
  try {
    // Environment assignments, runtime options and a `run` or `watch` subcommand come before the script;
    // a preloaded module is not the script, and a bundler command runs nothing.
    await writeFile(path.join(root, 'package.json'), JSON.stringify({ scripts: {
      test: 'node ./index.js && node ./cjs.js && node ./formatting.js',
      watch: 'tsx watch ./watched.js',
      configured: 'tsx --tsconfig ./tsconfig.json ./configured.js',
      flagged: 'ts-node --esm ./flagged.js',
      preloaded: 'node --require ./preload.js ./preloaded.js',
      env: 'NODE_ENV=production PORT=3000 node ./env.js',
      cross: 'cross-env NODE_ENV=production node ./cross.js',
      build: 'bun build ./bundle.js --outdir dist',
    } }))
    const files = ['index.js', 'cjs.js', 'formatting.js', 'watched.js', 'configured.js', 'flagged.js', 'preload.js',
      'preloaded.js', 'env.js', 'cross.js', 'bundle.js']
    for (const file of files) await writeFile(path.join(root, file), 'console.log(1)\n')
    // A bundler's index.html takes its folder's name.
    await mkdir(path.join(root, 'web'))
    await writeFile(path.join(root, 'web/index.html'), '<script type="module" src="./main.js"></script>')
    await writeFile(path.join(root, 'web/main.js'), 'console.log(1)\n')
    expect(await Bun.spawn(['git', 'init', '--quiet', root]).exited).toBe(0)
    const scan = (await javascript.scan(root, {}, await defaultFiles(root, 'javascript')))!
    expect(scan.entryPoints?.map(entry => entry.file).sort()).toEqual(['cjs.js', 'configured.js', 'cross.js', 'env.js',
      'flagged.js', 'formatting.js', 'index.js', 'preloaded.js', 'watched.js', 'web/main.js'])
    expect(scan.entryPoints?.find(entry => entry.file === 'web/main.js')?.name).toBe('web')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('declared commands and browser builds share source identity across declarations and scanner subsets', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-js-entries-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    const source = {
      'package.json': JSON.stringify({ name: 'workspace', dependencies: { react: '19.0.0' }, bin: { command: 'src/cli.ts', worker: 'src/worker.ts' } }),
      'tsconfig.json': JSON.stringify({ compilerOptions: { module: 'ESNext', target: 'ESNext', moduleResolution: 'Bundler', jsx: 'preserve' }, include: ['**/*.ts', '**/*.tsx'] }),
      'index.html': '<script type="module" src="/src/browser.ts"></script>',
      'src/cli.ts': "import { shared } from './shared'; import { library } from '../library/lib'; shared(); library();",
      'src/worker.ts': 'export const worker = 1;',
      'src/browser.ts': "import { shared } from './shared'; import { view } from './view'; shared(); view();",
      'src/view.tsx': 'export function view() { return <main />; }',
      'src/shared.ts': 'export function shared() {}',
      'library/package.json': JSON.stringify({ name: 'library', exports: './lib.ts' }),
      'library/lib.ts': 'export function library() {}',
      'build.ts': [
        "import { fileURLToPath } from 'node:url';",
        "const renderer = { entry: 'src/browser.ts' };",
        'Bun.build({ entrypoints: [fileURLToPath(new URL(`./${renderer.entry}`, import.meta.url))], target: "browser" });',
      ].join('\n'),
    }
    for (const [file, text] of Object.entries(source)) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true })
      await writeFile(path.join(root, file), text)
    }
    expect(await Bun.spawn(['git', 'init', '--quiet'], { cwd: root }).exited).toBe(0)
    const typescript = (await scanTypeScriptSource(root, await defaultFiles(root, 'typescript')))!
    const browserFacts = typescript.entryPoints!.filter(entry => entry.file === 'src/browser.ts')
    expect(browserFacts.map(entry => entry.declaration).sort()).toEqual(['build.ts', 'index.html'])
    expect(browserFacts.every(entry => entry.files.includes('src/view.tsx'))).toBe(true)
    expect(typescript.entryPoints!.find(entry => entry.file === 'src/cli.ts')!.files).not.toContain('library/lib.ts')
    const framework = (await scanReact(root, {}, await defaultFiles(root, 'react')))!
    expect(framework.entryPoints!.map(entry => entry.file)).toEqual(['src/browser.ts', 'src/browser.ts'])
    expect(framework.files.some(file => file.file === 'src/browser.ts')).toBe(true)
    await reconcileScanObservations(root, [framework, typescript])
    const model = await loadAnnotatedArchitecture(root)
    expect(model.elements.filter(element => element.kind === 'container')).toHaveLength(3)
    const owner = (file: string) => model.elements.find(element => element.code.some(reference => reference.file === file))!
    expect(owner('src/browser.ts').parent).toBe(owner('src/view.tsx').parent)
    for (const file of ['src/shared.ts', 'library/lib.ts']) {
      expect(model.elements.find(element => element.id === owner(file).parent)?.kind).toBe('system')
    }
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('excluding an execution declaration removes its fact even when source inventory is unchanged', async () => {
  const scan = createScanObservation({ scanner: { id: 'fixture', technology: 'fixture', engine: 'fixture', engineVersion: '1' },
    roots: [{ id: 'root', kind: 'source', name: 'Source' }],
    files: [{ file: 'entry', roots: ['root'], symbols: [] }],
    entryPoints: [{ file: 'entry', declaration: 'build', name: 'Run', files: ['entry'] }], diagnostics: [] })
  const registry = createScannerRegistry([{ plugin: { id: 'fixture', async scan() { return scan } }, included: () => true, excluded: file => file === 'build' }])
  const batch = await registry.collectObservations('.')
  expect(batch.observations[0]!.files).toEqual(scan.files)
  expect(batch.observations[0]!.entryPoints).toEqual([])
})
