import { expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'

import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildPackage, buildWorker } from '../plugins/scanners/java/build.ts'
import manifest from '../plugins/scanners/java/package.json'
import { summarizeMissingTypes } from '../plugins/scanners/java/src/missing-types.ts'
import { javaCommand, run } from '../plugins/scanners/java/src/process.ts'
import { scannerFiles } from '../src/scanner/modules/selection.ts'

import { createScanObservation, parseScanObservation, type ScanObservation, type ScannerPlugin } from '@groma/scanner'

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-java-test-'))
  await cp(path.resolve(import.meta.dir, '../test/fixtures/java-maven'), root, { recursive: true })
  const worker = path.join(root, 'worker.jar')
  await buildWorker(worker)
  return { root, worker }
}

async function compilerScan(root: string, worker: string) {
  const files = ['Caller', 'Port', 'Provider', 'Shapes', 'Unused'].map(name => `src/main/java/${name}.java`)
  return parseScanObservation(await run(javaCommand(), ['-jar', worker, root, '25', 'UTF-8'], root, `${files.join('\n')}`))
}

function calls(observation: ScanObservation) {
  const operations = new Map(observation.operations!.map(operation => [operation.id, operation]))
  return observation.invocations!.map(call => ({ ...call,
    caller: operations.get(call.source)!.name, providers: call.targets.map(id => operations.get(id)!.name),
  }))
}

test.concurrent('one Java worker keeps each project compiler context and evidence independent', async () => {
  const { root, worker } = await fixture()
  try {
    const files = ['Caller', 'Port', 'Provider', 'Shapes', 'Unused'].map(name => `src/main/java/${name}.java`)
    const projects = [{ root, release: '25', encoding: 'UTF-8' }]
    for (let index = 1; index < 6; index++) {
      const directory = path.join(root, `project-${index}`)
      await mkdir(directory)
      await cp(path.join(root, 'src'), path.join(directory, 'src'), { recursive: true })
      await writeFile(path.join(directory, 'src/main/java/Caller.java'), `package entry;
public class Caller {
  private static void step${index}() {}
  public static void run() { step${index}(); }
}`)
      const encoding = index === 5 ? 'UTF-16LE' : 'UTF-8'
      if (encoding === 'UTF-16LE') {
        for (const file of files) {
          const filename = path.join(directory, file)
          await writeFile(filename, Buffer.from(await readFile(filename, 'utf8'), 'utf16le'))
        }
      }
      projects.push({ root: directory, release: index === 4 ? '21' : '25', encoding })
    }
    const independent = await Promise.all(projects.map(project =>
      run(javaCommand(), ['-jar', worker, project.root, project.release, project.encoding], project.root, files.join('\n'))
        .then(parseScanObservation)))
    const args = projects.flatMap(project => [project.root, project.release, project.encoding])
    const batch = await run(javaCommand(), ['-jar', worker, ...args], root,
      projects.map(() => `${files.join('\n')}\n`).join('\n'))
    expect(batch.trim().split('\n').map(parseScanObservation)).toEqual(independent)
    expect(calls(independent[4]!).find(call => call.member === 'step4')).toMatchObject({
      providers: ['entry.Caller#step4()'], unresolved: false,
    })
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('Java compiler resolves overloads and preserves wrappers while virtual dispatch remains unknown', async () => {
  const { root, worker } = await fixture()
  try {
    const first = await compilerScan(root, worker)
    expect(await compilerScan(root, worker)).toEqual(first)
    const evidence = calls(first)
    expect(evidence).toContainEqual(expect.objectContaining({ caller: 'entry.Caller#run(sample.Port)',
      providers: ['sample.Provider#ship(int)'], unresolved: false }))
    expect(evidence).toContainEqual(expect.objectContaining({ caller: 'entry.Caller#wrap(java.lang.String)',
      providers: ['sample.Provider#ship(java.lang.String)'], unresolved: false }))
    expect(evidence).toContainEqual(expect.objectContaining({ caller: 'entry.Caller#run(sample.Port)',
      providers: ['entry.Caller#wrap(java.lang.String)'], unresolved: false }))
    expect(evidence).toContainEqual(expect.objectContaining({ line: 13, member: 'deliver', providers: [], unresolved: true }))
    expect(evidence).toContainEqual(expect.objectContaining({ line: 15, member: 'deliver',
      providers: ['sample.Provider#deliver(java.lang.String)'], unresolved: false }))
    expect(first.invocations!.every(call => !call.binding)).toBeTrue()
    expect(first.operations!.some(operation => operation.name === 'sample.Point#x()')).toBeFalse()
    expect(evidence.some(call => call.line === 17)).toBeFalse()
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('Java keeps later bindings after repeated compiler failures on unresolved generic casts', async () => {
  const { root, worker } = await fixture()
  try {
    const sources = {
      'B.java': 'abstract class B<T extends I> { void f() { Object o = (T) this; } }\n',
      'C.java': 'abstract class C<T extends I> { void g() { Object o = (T) this; } }\n',
      'I.java': 'interface I<T extends I> extends Missing {}\n',
      'Later.java': 'class Later { private static void step() {} static void run() { step(); } }\n',
    }
    for (const [file, source] of Object.entries(sources)) await writeFile(path.join(root, 'src/main/java', file), source)
    const files = Object.keys(sources).map(file => `src/main/java/${file}`).join('\n')
    const observation = parseScanObservation(await run(javaCommand(), ['-jar', worker, root, '25', 'UTF-8'], root, files))
    const step = calls(observation).find(call => call.member === 'step')
    expect(step).toMatchObject({ providers: ['Later#step()'], unresolved: false })
    // Equal diagnostics from the two interrupted classes are combined in the observation.
    const warning = observation.diagnostics.find(item => item.code === 'JAVA_ATTRIBUTION_CRASHED')
    expect(warning).toMatchObject({ severity: 'warning', message: expect.stringContaining('NullPointerException') })
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('Java retains proven local calls while missing external types and unresolved names leave calls unresolved', async () => {
  const { root, worker } = await fixture()
  try {
    await writeFile(path.join(root, 'src/main/java/Caller.java'), `package entry;
import unavailable.External;
import sample.Provider;
public class Caller {
  public static void run() { Provider.ship(1); Provider.ship(missing); External.work(); }
}`)
    const observation = await compilerScan(root, worker)
    const evidence = calls(observation)
    expect(evidence).toContainEqual(expect.objectContaining({ providers: ['sample.Provider#ship(int)'], unresolved: false }))
    expect(evidence.filter(call => call.member === 'ship' && call.unresolved)).toHaveLength(1)
    expect(evidence.find(call => call.member === 'work')).toMatchObject({ providers: [], unresolved: true })
    // The worker reports javac's own codes; the plugin folds the unresolved names into one summary.
    const summarized = summarizeMissingTypes(observation)!.diagnostics
    const missing = summarized.filter(item => item.code === 'JAVA_MISSING_EXTERNAL_TYPES')
    expect(missing).toHaveLength(1)
    // javac versions can report different counts for the same unresolved expressions.
    expect(Number.parseInt(missing[0]!.message, 10)).toBeGreaterThan(0)
    expect(summarized.some(item => item.code.startsWith('compiler.err.'))).toBeFalse()
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('private Java calls keep their source target when an external type is missing', async () => {
  const { root, worker } = await fixture()
  try {
    await writeFile(path.join(root, 'src/main/java/Caller.java'), `package entry;
public class Caller {
  private MissingType value() { return null; }
  private String consume(MissingType item) { return "ok"; }
  void run() { MissingType item = value(); consume(item); }
}`)
    const observation = await compilerScan(root, worker)
    const evidence = calls(observation)
    expect(evidence.find(call => call.member === 'value')).toMatchObject({
      providers: ['entry.Caller#value()'], unresolved: false,
    })
    expect(evidence.find(call => call.member === 'consume')).toMatchObject({
      providers: ['entry.Caller#consume(MissingType)'], unresolved: false,
    })
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('each variable of one Java field declaration is its own operation and caller', async () => {
  const { root, worker } = await fixture()
  try {
    await writeFile(path.join(root, 'src/main/java/Caller.java'), `package entry;
public class Caller {
  private static int low() { return 1; }
  private static int high() { return 2; }
  static int first = low(), second = high();
}`)
    const evidence = calls(await compilerScan(root, worker))
    expect(evidence.find(call => call.member === 'low')).toMatchObject({ caller: expect.stringContaining('first') })
    expect(evidence.find(call => call.member === 'high')).toMatchObject({ caller: expect.stringContaining('second') })
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a Java method javac leaves unattributed is still the caller of its body', async () => {
  const { root, worker } = await fixture()
  try {
    await writeFile(path.join(root, 'src/main/java/Caller.java'), `package entry;
public class Caller extends MissingBase {
  Caller(Object value) {
    super(value == null ? null : new Object() {
      public void callback() { step(); }
    });
  }
  private static void step() {}
}`)
    const observation = await compilerScan(root, worker)
    const step = calls(observation).find(call => call.member === 'step')!
    expect(step.caller).toContain('callback')
    expect(observation.operations!.find(operation => operation.name === step.caller)!.tokens).toBeUndefined()
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a modular Java project keeps authored local calls', async () => {
  const { root, worker } = await fixture()
  try {
    await writeFile(path.join(root, 'src/main/java/module-info.java'), 'module example {}\n')
    await mkdir(path.join(root, 'src/main/java/demo'), { recursive: true })
    await writeFile(path.join(root, 'src/main/java/demo/A.java'),
      'package demo; public class A { private static void step() {} public static void start() { step(); } }\n')
    const files = 'src/main/java/module-info.java\nsrc/main/java/demo/A.java\n'
    const observation = parseScanObservation(await run(javaCommand(), ['-jar', worker, root, '25', 'UTF-8'], root, files))
    const evidence = calls(observation)
    expect(evidence.find(call => call.member === 'step')).toMatchObject({ providers: ['demo.A#step()'], unresolved: false })
    expect(observation.diagnostics.some(item => item.code === 'compiler.err.file.sb.on.source.or.patch.path.for.module')).toBeFalse()
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('Java folds missing external types from every project into one summary', () => {
  const error = (file: string, line: number, code: string, message: string) => ({ severity: 'warning', code, message, file, line })
  const observation = createScanObservation({
    scanner: { id: 'java', technology: 'java', engine: 'javac-tree', engineVersion: '25' },
    roots: [],
    files: [],
    diagnostics: [
      error('one/src/A.java', 2, 'compiler.err.doesnt.exist', 'package alpha does not exist'),
      error('one/src/A.java', 5, 'compiler.err.cant.resolve.location', 'cannot find symbol'),
      error('two/src/B.java', 2, 'compiler.err.doesnt.exist', 'package beta does not exist'),
      error('two/src/B.java', 3, 'compiler.err.doesnt.exist', 'package beta does not exist'),
      error('two/src/B.java', 7, 'compiler.err.cant.resolve', 'cannot find symbol'),
      error('two/src/B.java', 9, 'compiler.err.prob.found.req', 'incompatible types'),
    ],
  })
  const diagnostics = summarizeMissingTypes(observation)!.diagnostics
  const missing = diagnostics.filter(item => item.code === 'JAVA_MISSING_EXTERNAL_TYPES')
  expect(missing).toHaveLength(1)
  expect(missing[0]!.message).toStartWith('5 ')
  expect(missing[0]!.message).toContain('packages: beta, alpha.')
  expect(diagnostics.map(item => item.code).sort()).toEqual(['JAVA_MISSING_EXTERNAL_TYPES', 'compiler.err.prob.found.req'])
})

test.concurrent('Java reads no build script or source outside its files, while a ! pattern restores a package folder a default names', async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'groma-java-exclusions-'))
  try {
    const root = path.join(temporary, 'project')
    const artifact = path.join(temporary, 'scanner')
    if (process.env.GROMA_TEST_JAVA_PACKAGE) await cp(process.env.GROMA_TEST_JAVA_PACKAGE, artifact, { recursive: true })
    else await buildPackage(artifact)
    const files: Record<string, string> = {
      'build.gradle': "sourceSets.main.java.srcDirs = ['src/main/java', 'build/generated/java']\n",
      'src/main/java/shop/Orders.java': 'package shop; public class Orders {}\n',
      // The default `build/` also names this package folder, which a line in the scanner's own list restores.
      'src/main/java/shop/build/Tool.java': 'package shop.build; public class Tool {}\n',
      // If read, the declared root in the build directory fails the scan, and the script in Maven's output adds a warning.
      'build/generated/java/shop/Broken.java': 'package shop; public class Broken {\n',
      'target/plugin/build.gradle': 'sourceCompatibility = libs.versions.java.get()\n',
    }
    for (const [file, text] of Object.entries(files)) {
      await mkdir(path.join(root, path.dirname(file)), { recursive: true })
      await writeFile(path.join(root, file), text)
    }
    const git = Bun.spawn(['git', 'init', '--quiet', root], { stdout: 'ignore', stderr: 'pipe' })
    expect(await git.exited, await new Response(git.stderr).text()).toBe(0)
    const java: ScannerPlugin = (await import(pathToFileURL(path.join(artifact, 'src/index.js')).href)).default
    const { include, exclude } = manifest.groma.scanner
    const selected = await scannerFiles(root, { include, exclude: [...exclude, '!src/main/java/shop/build/'] })
    const observation = (await java.scan(root, {}, selected))!
    expect(observation.files.map(file => file.file).sort())
      .toEqual(['src/main/java/shop/Orders.java', 'src/main/java/shop/build/Tool.java'])
    expect(observation.diagnostics.filter(diagnostic => diagnostic.file !== undefined && !selected.includes(diagnostic.file))).toEqual([])
  } finally { await rm(temporary, { recursive: true, force: true }) }
}, 120000)
