import { expect, test } from 'bun:test'
import { chmod, cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { runInitCommand, type InitCommandDependencies, type InitCommandUi } from '../src/init-command.ts'
import { readGromaConfig, writeGromaConfig } from '../src/config.ts'

const source = path.resolve(import.meta.dir, '../src')

/**
 * Runs a script in a child process whose PATH starts with a fake `backlog` CLI, so the bundled Backlog.md work source
 * finds it. The CLI prints the version in `<root>/version`, logs every call to `<root>/calls` and lists one task.
 */
async function withFakeBacklog(root: string, version: string, script: string, available = true): Promise<Record<string, unknown>> {
  const bin = path.join(root, 'bin')
  await mkdir(bin)
  await writeFile(path.join(root, 'version'), version)
  const executable = path.join(bin, process.platform === 'win32' ? 'backlog.ts' : 'backlog')
  if (available) await writeFile(executable, `#!${process.execPath}
    import { appendFileSync, readFileSync } from 'node:fs'
    const args = process.argv.slice(2)
    appendFileSync(${JSON.stringify(path.join(root, 'calls'))}, args.join(' ') + '\\n')
    if (args[0] === '--version') console.log(readFileSync(${JSON.stringify(path.join(root, 'version'))}, 'utf8'))
    else if (args[0] === 'config') console.log('To Do')
    else console.log(JSON.stringify({ tasks: [{ id: 'TASK-1', title: 'One', status: 'To Do', assignees: [], references: [], modifiedFiles: [], acceptanceCriteriaCount: 0, acceptanceCriteriaCompleted: 0, updatedAt: null }] }))
  `)
  if (available) {
    if (process.platform === 'win32') await writeFile(path.join(bin, 'backlog.cmd'), `@"${process.execPath}" "${executable}" %*\r\n`)
    else await chmod(executable, 0o755)
  }
  const file = path.join(root, 'probe.ts')
  await writeFile(file, `
    import { readFile, writeFile } from 'node:fs/promises'
    import { addPlugin, pluginPresence, removePlugin } from ${JSON.stringify(path.join(source, 'plugins/management.ts'))}
    import { readGromaConfig, updateGromaConfig } from ${JSON.stringify(path.join(source, 'config.ts'))}
    import { workSourceSession } from ${JSON.stringify(path.join(source, 'work/sources.ts'))}
    const root = ${JSON.stringify(root)}
    const calls = () => readFile(root + '/calls', 'utf8').then(text => text.trim().split('\\n'), () => [])
    const result = {}
    ${script}
    console.log(JSON.stringify(result))
  `)
  const executablePath = [bin]
  // The Windows adapter uses cmd.exe to launch the fake npm-style command shim.
  if (process.platform === 'win32') executablePath.push(`${process.env.SystemRoot}\\System32`)
  const child = Bun.spawn([process.execPath, file], {
    cwd: root, stdout: 'pipe', stderr: 'pipe', env: { ...process.env, PATH: executablePath.join(path.delimiter) },
  })
  const [code, stdout, stderr] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()])
  expect(code, stderr).toBe(0)
  return JSON.parse(stdout)
}

/** A project that lists no plugins. `flows` has scanned components; `empty-project` has none, so its setup is unfinished. */
async function project(fixture: 'flows' | 'empty-project' = 'flows'): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-work-selection-'))
  await cp(path.resolve(import.meta.dir, '../test/fixtures', fixture), root, { recursive: true })
  await writeGromaConfig(root, { scanners: [], workSources: [] })
  return root
}

test.concurrent('the Backlog.md CLI runs only while config.json lists Backlog.md, added by id with its installed version', async () => {
  const root = await project()
  try {
    const result = await withFakeBacklog(root, '1.53.0', `
      const session = await workSourceSession(root)
      result.unlisted = (await session.read()).items.length
      result.callsBeforeAdding = await calls()
      await addPlugin(root, 'backlog')
      result.workSources = (await readGromaConfig(root)).workSources
      await session.reconfigure()
      result.listed = (await session.read()).items.map(item => item.id)
      await removePlugin(root, 'backlog')
      await session.reconfigure()
      result.removed = (await session.read()).items.length
    `)
    expect(result).toEqual({
      unlisted: 0, callsBeforeAdding: [], workSources: [{ id: 'backlog', version: '1.53.0' }], listed: ['TASK-1'], removed: 0,
    })
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('embedded setup uses the host version without a separate Backlog CLI', async () => {
  const root = await project()
  try {
    const result = await withFakeBacklog(root, '', `
      import { backlogOffer, setUpBacklog } from ${JSON.stringify(path.join(source, 'init-command.ts'))}
      process.env.GROMA_WORK_URL = 'http://127.0.0.1:6420/api/internal/groma-work'
      process.env.GROMA_WORK_VERSION = '1.57.4'
      result.included = (await backlogOffer(root)).installed
      await setUpBacklog(root, 'Shop')
      result.sources = (await readGromaConfig(root)).workSources
      result.ready = (await pluginPresence(root))[0].present
      process.env.GROMA_WORK_VERSION = '1.53.0'
      result.older = (await pluginPresence(root))[0].present
    `, false)
    expect(result).toEqual({ included: true, sources: [{ id: 'backlog', version: '1.57.4' }], ready: true, older: false })
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('only the hosted task stream can wait indefinitely and closing its watch cancels it', async () => {
  const root = await project()
  try {
    const result = await withFakeBacklog(root, '', `
      process.env.GROMA_WORK_URL = 'http://127.0.0.1:6420/api/internal/groma-work'
      globalThis.fetch = async (url, options) => {
        if (url.pathname.endsWith('/events')) {
          result.streamTimeout = options.timeout
          options.signal.addEventListener('abort', () => { result.closed = true })
          return new Response('data: change\\n\\n')
        }
        result.readTimeout = options.timeout
        return Response.json({ items: [] })
      }
      const session = await workSourceSession(root)
      await session.read()
      const change = Promise.withResolvers()
      const watch = session.watch(change.resolve)
      await change.promise
      await watch.close()
    `, false)
    expect(result.streamTimeout).toBe(false)
    expect(result.readTimeout).not.toBe(false)
    expect(result.closed).toBe(true)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a Backlog.md CLI older than the version config.json lists counts as missing', async () => {
  const root = await project()
  try {
    await writeGromaConfig(root, { scanners: [], workSources: [{ id: 'backlog', version: '1.53.0' }] })
    const result = await withFakeBacklog(root, '1.2.0', `
      result.older = (await pluginPresence(root)).map(({ id, present }) => ({ id, present }))
      await writeFile(root + '/version', '1.53.0')
      result.current = (await pluginPresence(root)).map(({ id, present }) => ({ id, present }))
    `)
    expect(result).toEqual({ older: [{ id: 'backlog', present: false }], current: [{ id: 'backlog', present: true }] })
  } finally { await rm(root, { recursive: true, force: true }) }
})

/** config.json as a person could write it by hand; the writer refuses what the parser refuses. */
async function handWritten(root: string, config: unknown): Promise<void> {
  await writeFile(path.join(root, 'groma/config.json'), JSON.stringify(config))
}

test.concurrent('automaticUpdates accepts booleans, preserves the project choice and rejects a non-boolean', async () => {
  const root = await project()
  try {
    for (const automaticUpdates of [true, false]) {
      await writeGromaConfig(root, { scanners: [], workSources: [], automaticUpdates })
      expect((await readGromaConfig(root)).automaticUpdates).toBe(automaticUpdates)
    }
    await handWritten(root, { scanners: [], automaticUpdates: 'false' })
    await expect(readGromaConfig(root)).rejects.toThrow('automaticUpdates')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a config.json with a second work-source entry is refused when read and when written', async () => {
  const root = await project()
  const workSources = [{ id: 'backlog', version: '1.0.0' }, { id: 'other', version: '1.0.0' }]
  try {
    await expect(writeGromaConfig(root, { scanners: [], workSources })).rejects.toThrow('at most one work source')
    await handWritten(root, { scanners: [], workSources })
    await expect(readGromaConfig(root)).rejects.toThrow('at most one work source')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a plugin id shared by a scanner and a work source is refused when read and when written', async () => {
  const root = await project()
  const config = {
    scanners: [{ id: 'backlog', source: './scanner', include: ['**/*.fixture'] }],
    workSources: [{ id: 'backlog', version: '1.0.0' }],
  }
  try {
    await expect(writeGromaConfig(root, config)).rejects.toThrow('more than once')
    await handWritten(root, config)
    await expect(readGromaConfig(root)).rejects.toThrow('more than once')
  } finally { await rm(root, { recursive: true, force: true }) }
})

/**
 * Runs the interactive wizard with every prompt answered.
 * The `backlog` CLI exists and Backlog.md is not initialized unless overridden.
 */
async function runWizard(
  root: string,
  overrides: Partial<InitCommandDependencies>,
  { installBacklog = false, upgrade = true } = {},
) {
  const errors: string[] = []
  const asked: string[] = []
  let upgradeOffered = false
  const ui: InitCommandUi = {
    confirmUpgrade: async () => { upgradeOffered = true; return upgrade },
    cancel() {}, intro() {}, note() {}, outro() {}, error: message => { errors.push(message) },
    confirmInit: async () => true, confirmOpenWeb: async () => false, confirmScan: async () => false,
    confirmBacklogInstall: async () => { asked.push('install Backlog.md'); return installBacklog },
    directory: async () => 'groma', install: async (_message, operation) => operation(),
    projectName: async current => current, selectScanners: async () => [],
  }
  const outcome = await runInitCommand({ repositoryRoot: root, interactive: true, opensViewer: true }, { openWeb: async () => {} }, {
    ui, gitInitialized: async () => true, setupScanners: async () => true,
    backlogAvailable: () => true, backlogInitialized: async () => false, ...overrides,
  })
  return { asked, errors, outcome, upgradeOffered }
}

test.concurrent('declining a format change leaves the old bundle intact and accepting it only asks once', async () => {
  const root = await project()
  try {
    const index = path.join(root, 'groma/index.md')
    const original = await readFile(index, 'utf8')
    const declined = await runWizard(root, {}, { upgrade: false })
    expect(declined.outcome).toBe('cancelled')
    expect(await readFile(index, 'utf8')).toBe(original)
    expect((await runWizard(root, {})).upgradeOffered).toBe(true)
    expect(await readFile(index, 'utf8')).toContain('okf_version: "0.3"')
    expect((await runWizard(root, {})).upgradeOffered).toBe(false)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('browser setup initializes a named board with the noninteractive Backlog options', async () => {
  const root = await project()
  try {
    const result = await withFakeBacklog(root, '1.57.4', `
      import { setUpBacklog } from ${JSON.stringify(path.join(source, 'init-command.ts'))}
      await setUpBacklog(root, 'Open Library', { backlogInitialized: async () => false })
      result.init = (await calls()).filter(line => line.startsWith('init '))
    `)
    expect(result.init).toEqual(['init Open Library --defaults --auto-open-browser false'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('groma init reports a failed Backlog initialization when config.json already lists Backlog.md', async () => {
  const root = await project()
  try {
    await writeGromaConfig(root, { scanners: [], workSources: [{ id: 'backlog', version: '1.0.0' }] })
    expect((await runWizard(root, { initializeBacklog: async () => false })).errors).toHaveLength(1)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('with the Backlog.md CLI installed, groma init adds Backlog.md without asking, then initializes it', async () => {
  const root = await project('empty-project')
  const steps: string[] = []
  try {
    const { asked, errors } = await runWizard(root, {
      addBacklog: async () => {
        await writeGromaConfig(root, { scanners: [], workSources: [{ id: 'backlog', version: '1.0.0' }] })
        steps.push('add')
      },
      initializeBacklog: async () => { steps.push('initialize'); return true },
    })
    expect(asked).toEqual([])
    expect(steps).toEqual(['add', 'initialize'])
    expect(errors).toEqual([])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('without the Backlog.md CLI, groma init offers to install it and adds nothing when declined', async () => {
  const root = await project('empty-project')
  let added = 0
  try {
    const { asked } = await runWizard(root, { backlogAvailable: () => false, addBacklog: async () => { added++ } })
    expect(asked).toEqual(['install Backlog.md'])
    expect(added).toBe(0)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('groma init reports a Backlog.md that cannot be added and continues without initializing it', async () => {
  const root = await project('empty-project')
  let initialized = 0
  try {
    const { errors, outcome } = await runWizard(root, {
      addBacklog: async () => { throw new Error('Could not run bun add --global backlog.md@latest.') },
      initializeBacklog: async () => { initialized++; return true },
    })
    expect(outcome).toBe('completed')
    expect(errors).toHaveLength(1)
    expect(initialized).toBe(0)
  } finally { await rm(root, { recursive: true, force: true }) }
})

for (const installed of [true, false]) {
  test.concurrent(`groma init adds no Backlog.md to a scanned project when its CLI is ${installed ? 'installed' : 'missing'}`, async () => {
    const root = await project()
    let added = 0
    try {
      const { asked, outcome } = await runWizard(root, { backlogAvailable: () => installed, addBacklog: async () => { added++ } }, { installBacklog: true })
      expect({ added, asked, outcome }).toEqual({ added: 0, asked: [], outcome: 'completed' })
    } finally { await rm(root, { recursive: true, force: true }) }
  })
}


test.concurrent('reading old settings preserves their choices and saving them registers Backlog once', async () => {
  const root = await project()
  const legacy = {
    scanners: [{ id: 'typescript', source: '@groma/scanner-typescript@0.2.2', include: ['**/*.ts'],
      exclude: ['generated/**'], settings: { workspace: 'application' } }],
    exclude: ['vendor/**'], useGitignore: false,
  }
  try {
    await rm(path.join(root, 'groma/config.json'))
    await writeFile(path.join(root, 'groma/scanners.json'), JSON.stringify(legacy))
    const result = await withFakeBacklog(root, '1.53.0', `
      result.config = await readGromaConfig(root)
      result.configAfterRead = await Bun.file(root + '/groma/config.json').exists()
      result.legacyAfterRead = await Bun.file(root + '/groma/scanners.json').exists()
      await updateGromaConfig(root, current => current)
      result.saved = JSON.parse(await readFile(root + '/groma/config.json', 'utf8'))
      result.legacyExists = await Bun.file(root + '/groma/scanners.json').exists()
      await removePlugin(root, 'backlog')
      result.afterRemoval = (await readGromaConfig(root)).workSources
      result.calls = await calls()
    `)
    const converted = { ...legacy, workSources: [{ id: 'backlog', version: '1.53.0' }] }
    expect(result).toEqual({
      config: converted, configAfterRead: false, legacyAfterRead: true, saved: converted,
      legacyExists: false, afterRemoval: [], calls: ['--version', '--version'],
    })
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('an old .groma configuration converts without installing a missing Backlog CLI', async () => {
  const root = await project()
  try {
    await rename(path.join(root, 'groma'), path.join(root, '.groma'))
    await rm(path.join(root, '.groma/config.json'))
    await writeFile(path.join(root, '.groma/scanners.json'), JSON.stringify({ scanners: [] }))
    const result = await withFakeBacklog(root, '1.53.0', `
      await updateGromaConfig(root, current => current)
      result.config = await readGromaConfig(root)
      result.saved = JSON.parse(await readFile(root + '/.groma/config.json', 'utf8'))
      result.legacyExists = await Bun.file(root + '/.groma/scanners.json').exists()
      result.calls = await calls()
    `, false)
    const converted = { scanners: [], workSources: [] }
    expect(result).toEqual({ config: converted, saved: converted, legacyExists: false, calls: [] })
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('an explicit config.json is unchanged and never reads an old file or probes the Backlog CLI', async () => {
  const root = await project()
  try {
    await writeFile(path.join(root, 'groma/scanners.json'), '{')
    const before = await readFile(path.join(root, 'groma/config.json'), 'utf8')
    const result = await withFakeBacklog(root, '1.53.0', `
      result.config = await readGromaConfig(root)
      result.calls = await calls()
    `)
    expect(result).toEqual({ config: { scanners: [], workSources: [] }, calls: [] })
    expect(await readFile(path.join(root, 'groma/config.json'), 'utf8')).toBe(before)
    expect(await readFile(path.join(root, 'groma/scanners.json'), 'utf8')).toBe('{')
  } finally { await rm(root, { recursive: true, force: true }) }
})


test.concurrent('the upgrade preserves a legacy scanner that already owns the backlog plugin ID', async () => {
  const root = await project()
  const legacy = { scanners: [{ id: 'backlog', source: '@example/scanner-backlog@1.0.0', include: ['**/*.ts'] }] }
  try {
    await rm(path.join(root, 'groma/config.json'))
    await writeFile(path.join(root, 'groma/scanners.json'), JSON.stringify(legacy))
    const result = await withFakeBacklog(root, '1.53.0', `
      await updateGromaConfig(root, current => current)
      result.config = await readGromaConfig(root)
      result.saved = JSON.parse(await readFile(root + '/groma/config.json', 'utf8'))
      result.legacyExists = await Bun.file(root + '/groma/scanners.json').exists()
      result.calls = await calls()
    `)
    const converted = { ...legacy, workSources: [] }
    expect(result).toEqual({ config: converted, saved: converted, legacyExists: false, calls: [] })
  } finally { await rm(root, { recursive: true, force: true }) }
})

for (const concurrentVersion of ['1.54.0', '1.53.0']) {
  test.concurrent(`Backlog updates ${concurrentVersion === '1.53.0' ? 'accept an already applied result' : 'preserve a concurrent version choice'}`, async () => {
    const root = await project()
    try {
      await writeGromaConfig(root, { scanners: [], workSources: [{ id: 'backlog', version: '1.0.0' }] })
      const result = await withFakeBacklog(root, '1.53.0', `
        const { updatePlugin } = await import(${JSON.stringify(path.join(source, 'plugins/management.ts'))})
        const { writeGromaConfig } = await import(${JSON.stringify(path.join(source, 'config.ts'))})
        const { bundledWorkSources } = await import(${JSON.stringify(path.join(source, 'work/sources.ts'))})
        const started = Promise.withResolvers(), release = Promise.withResolvers()
        bundledWorkSources.backlog.installTool = async () => { started.resolve(); await release.promise }
        const updating = updatePlugin(root, 'backlog')
        await started.promise
        await writeGromaConfig(root, { scanners: [], workSources: [{ id: 'backlog', version: '${concurrentVersion}' }] })
        release.resolve()
        try { await updating } catch (error) { result.error = error.message }
        result.version = (await readGromaConfig(root)).workSources[0].version
      `)
      expect(result.version).toBe(concurrentVersion)
      if (concurrentVersion === '1.53.0') expect(result.error).toBeUndefined()
      else expect(result.error).toContain('selection changed')
    } finally { await rm(root, { recursive: true, force: true }) }
  })
}
