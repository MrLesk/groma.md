import { expect, test } from 'bun:test'
import { appendFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import rustPackage from '../plugins/scanners/rust/package.json'
import rust, { readRustCodeStructure, scanRustSource } from '../plugins/scanners/rust/src/index.ts'
import { execute, readRustProject, rustProjects } from '../plugins/scanners/rust/src/project.ts'
import { scannerFiles } from '../src/scanner/modules/selection.ts'

const { include, exclude } = rustPackage.groma.scanner
/** The files Groma hands the Rust scanner in this repository, under the package's default lists. */
const rustFiles = (root: string) => scannerFiles(root, { include, exclude })
/** The files the package's include list names, before exclusions: what the source listing narrows. */
const candidates = (root: string) => scannerFiles(root, { include })

async function fixture(action: (root: string) => Promise<void>, directory = '') {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-rust-workspace-'))
  try {
    const files = JSON.parse(await readFile(path.resolve(import.meta.dir, '../test/fixtures/rust-workspace.json'), 'utf8'))
    for (const [file, source] of Object.entries(files)) {
      const filename = path.join(root, directory, file)
      await mkdir(path.dirname(filename), { recursive: true })
      await writeFile(filename, source as string)
    }
    await execute('git', ['init', '--quiet', root])
    await action(root)
  } finally { await rm(root, { recursive: true, force: true }) }
}

test.concurrent('implicit path members inherit editions only when declared and retain local dependencies', async () => {
  await fixture(async root => {
    expect(await rustProjects(root, {}, await rustFiles(root))).toEqual([path.join(root, 'Cargo.toml')])
    const input = await readRustProject(root, {}, await rustFiles(root))
    expect(input.crates).toHaveLength(3)
    expect(Object.fromEntries(input.crates.map(crate => [crate.display_name, crate.edition])))
      .toEqual({ app: '2024', service: '2024', support: '2015' })
    const dependencies = Object.fromEntries(input.crates.map(crate => [crate.display_name,
      crate.deps.map(dependency => input.crates[dependency.crate]!.display_name),
    ]))
    // Dev dependencies contribute workspace membership, but not calls in the library graph.
    expect(dependencies).toEqual({ app: ['service'], service: [], support: ['service'] })
  })
})

test.concurrent('a nested workspace loads its shared Rust sources without walking the rest of the repository', async () => {
  await fixture(async root => {
    const project = await readRustProject(root, { manifest: 'nested/Cargo.toml' }, await rustFiles(root))
    const sharedDirectory = path.join(root, 'nested')
    for (const crate of project.crates) expect(crate.source.include_dirs).toEqual([sharedDirectory])
  }, 'nested')
})

test.concurrent('a workspace is one project when its members are listed before its manifest', async () => {
  await fixture(async root => {
    // Reversed, every member manifest comes before the workspace's, as in a sorted listing when a member directory
    // is named `0-tool` or `Alpha`.
    const files = (await rustFiles(root)).toReversed()
    expect(await rustProjects(root, {}, files)).toEqual([path.join(root, 'Cargo.toml')])
  })
})

test.concurrent('a workspace root that is also a package is a project', async () => {
  await fixture(async root => {
    await appendFile(path.join(root, 'Cargo.toml'), '[package]\nname = "root"\nversion = "0.1.0"\n')
    expect(await rustProjects(root, {}, await rustFiles(root))).toEqual([path.join(root, 'Cargo.toml')])
  })
})

test.concurrent('selecting a workspace member keeps its inherited edition and local dependency', async () => {
  await fixture(async root => {
    const input = await readRustProject(root, { manifest: 'app/Cargo.toml' }, await rustFiles(root))
    const app = input.crates.find(crate => crate.display_name === 'app')!
    expect(app.edition).toBe('2024')
    expect(app.deps.map(dependency => input.crates[dependency.crate]!.display_name)).toContain('service')
  })
})

test.concurrent('explicit binaries without paths use Cargo source conventions even with autobins disabled', async () => {
  await fixture(async root => {
    await writeFile(path.join(root, 'app/Cargo.toml'), '[package]\nname = "app"\nversion = "0.1.0"\nautobins = false\n[[bin]]\nname = "app"\n[[bin]]\nname = "tool"\n')
    await mkdir(path.join(root, 'app/src/bin/tool'), { recursive: true })
    await writeFile(path.join(root, 'app/src/main.rs'), 'fn main() {}\n')
    await writeFile(path.join(root, 'app/src/bin/tool/main.rs'), 'fn main() {}\n')
    const input = await readRustProject(root, { manifest: 'app/Cargo.toml' }, await rustFiles(root))
    expect(input.executables.map(entry => path.relative(root, entry.file).split(path.sep).join('/'))).toEqual(['app/src/main.rs', 'app/src/bin/tool/main.rs'])
  })
})

test.concurrent('binary targets require their declared features to be active', async () => {
  await fixture(async root => {
    await writeFile(path.join(root, 'app/Cargo.toml'), '[package]\nname = "app"\nversion = "0.1.0"\n[features]\ndefault = ["enabled"]\nenabled = []\noptional = []\n[[bin]]\nname = "ready"\npath = "src/bin/ready.rs"\nrequired-features = ["enabled"]\n[[bin]]\nname = "gated"\npath = "src/bin/gated.rs"\nrequired-features = ["optional"]\n')
    await mkdir(path.join(root, 'app/src/bin'), { recursive: true })
    await writeFile(path.join(root, 'app/src/bin/ready.rs'), 'fn main() {}\n')
    await writeFile(path.join(root, 'app/src/bin/gated.rs'), 'fn main() {}\n')
    const input = await readRustProject(root, { manifest: 'app/Cargo.toml' }, await rustFiles(root))
    expect(input.executables.map(entry => entry.name)).toEqual(['ready'])
  })
})

test.concurrent('Rust source listing includes shared path modules outside target directories', async () => {
  await fixture(async root => {
    expect(await rust.listSourceFiles(root, {}, await candidates(root))).toContain('shared.rs')
  })
})

const nativeTest = process.env.GROMA_TEST_RUST ? test.concurrent : test.skip
nativeTest('Rust reads shared path modules and resolves calls across inherited workspace members', async () => {
  await fixture(async root => {
    const observation = (await rust.scan(root, {}, await rustFiles(root)))!
    expect(observation.files).toHaveLength(4)
    expect(await rust.listSourceFiles(root, {}, await candidates(root))).toEqual(observation.files.map(file => file.file).sort())
    expect(observation.files.filter(file => file.file === 'shared.rs')).toHaveLength(1)
    expect(observation.diagnostics.some(item => item.code === 'rust-unsupported-compilation-contexts'
      && item.file === 'shared.rs')).toBe(true)
    const operations = new Map(observation.operations!.map(operation => [operation.id, operation]))
    const calls = observation.invocations!.map(call => ({ caller: operations.get(call.source)?.name,
      targets: call.targets.map(target => operations.get(target)?.file), unresolved: call.unresolved }))
    expect(calls).toEqual([
      { caller: 'start', targets: ['service/src/lib.rs'], unresolved: false },
      { caller: 'gen', targets: ['service/src/lib.rs'], unresolved: false },
    ])
  })
}, 60000)

nativeTest('Rust lists vendored source, reads no manifest or module outside its files, and reads a restored file', async () => {
  await fixture(async root => {
    // Each vendored input fails the scan if read: a crate and a module with invalid syntax.
    const files = {
      'vendor/broken/Cargo.toml': '[package]\nname = "broken"\nversion = "0.1.0"\n',
      'vendor/broken/src/lib.rs': 'pub fn broken(\n',
      'service/src/lib.rs': '#[path = "../../shared.rs"]\nmod shared;\nmod vendor;\nmod routes_generated;\npub fn run() {}\n',
      'service/src/vendor/mod.rs': 'pub fn broken(\n',
      'service/src/routes_generated.rs': 'pub fn routes() {}\n',
    }
    for (const [file, source] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true })
      await writeFile(path.join(root, file), source)
    }
    // Vendoring is a default exclusion rather than a rule in code, so the listing still names vendored source.
    expect(await rust.listSourceFiles(root, {}, await candidates(root))).toContain('vendor/broken/src/lib.rs')
    // A global pattern hides generated files, and a `!` pattern in the scanner's own list restores one.
    const selected = await scannerFiles(root, { include, exclude: ['*_generated.rs', ...exclude, '!service/src/routes_generated.rs'] })
    expect((await rust.scan(root, {}, selected))!.files.map(file => file.file).sort()).toEqual([
      'app/src/lib.rs', 'service/src/lib.rs', 'service/src/routes_generated.rs', 'shared.rs', 'support/src/lib.rs',
    ])
  })
}, 60000)

nativeTest('a default feature activates a local dependency feature and its source module', async () => {
  await fixture(async root => {
    await writeFile(path.join(root, 'app/Cargo.toml'), '[package]\nname = "app"\nversion = "0.1.0"\nedition.workspace = true\n[dependencies]\nservice.workspace = true\n[features]\ndefault = ["service/extra"]\n')
    await writeFile(path.join(root, 'service/Cargo.toml'), '[package]\nname = "service"\nversion = "0.1.0"\nedition.workspace = true\n[features]\nextra = []\n')
    await writeFile(path.join(root, 'service/src/lib.rs'), 'pub fn run() {}\n#[cfg(feature = "extra")] mod extra;\n')
    await writeFile(path.join(root, 'service/src/extra.rs'), 'pub fn enabled() {}\n')
    const observation = (await rust.scan(root, {}, await rustFiles(root)))!
    expect(observation.files.map(file => file.file)).toContain('service/src/extra.rs')
  })
}, 60000)

test.concurrent('Rust validates optional timeoutSeconds and reports manifest, timeout, and termination details', async () => {
  await fixture(async root => {
    const files = await rustFiles(root)
    for (const invalid of [0, -3, 1.5, '120']) {
      await expect(rust.checkReadiness(root, { timeoutSeconds: invalid }, files))
        .rejects.toThrow('settings.timeoutSeconds must be a positive integer')
    }

    const slowWorker = path.join(root, 'slow-worker.mjs')
    await writeFile(slowWorker, 'setInterval(() => {}, 1000)\n')
    await expect(scanRustSource(root, { manifest: 'app/Cargo.toml', timeoutSeconds: 1 }, files, slowWorker))
      .rejects.toThrow(/RUST_ANALYSIS_FAILED \(app\/Cargo\.toml\):.*timed out after 1s.*timeoutSeconds/)
    await expect(readRustCodeStructure(root, [{ file: 'app/src/lib.rs', symbols: [] }], { timeoutSeconds: 1 }, slowWorker))
      .rejects.toThrow(/RUST_ANALYSIS_FAILED \(outline\):.*timed out after 1s/)

    const crashingWorker = path.join(root, 'crashing-worker.mjs')
    await writeFile(crashingWorker, 'process.stderr.write("RUST_ANALYSIS_FAILED: engine panicked in hir\\n"); process.exit(7)\n')
    await expect(scanRustSource(root, { manifest: 'service/Cargo.toml' }, files, crashingWorker))
      .rejects.toThrow(/RUST_ANALYSIS_FAILED \(service\/Cargo\.toml\):.*engine panicked in hir \(exited with code 7/)

    if (process.platform !== 'win32') {
      const killedWorker = path.join(root, 'killed-worker.mjs')
      await writeFile(killedWorker, 'process.kill(process.pid, "SIGKILL")\n')
      await expect(scanRustSource(root, { manifest: 'app/Cargo.toml' }, files, killedWorker))
        .rejects.toThrow(/RUST_ANALYSIS_FAILED \(app\/Cargo\.toml\):.*terminated by signal SIGKILL/)
    }
  })
}, 15000)
