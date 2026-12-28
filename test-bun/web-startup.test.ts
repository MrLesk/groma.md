import { expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { EMPTY_WORK_SNAPSHOT, type WorkSource } from '@groma/work-source'
import { readGromaConfig, writeGromaConfig } from '../src/config.ts'
import { startWebViewer } from '../src/viewers/web/server.ts'
import { loadProjectProfile } from '../src/project-profile.ts'
import { createScannerSession } from '../src/scanner/session.ts'

function emptyWorkSource(): WorkSource {
  return {
    async read() { return EMPTY_WORK_SNAPSHOT },
    async readItem() { throw new Error('No work items in this fixture') },
    watch() { return { close() {} } },
  }
}

interface StartupEvent {
  phase: string
  scanners?: string[]
  scannerNames?: string[]
}

async function startupEvents(url: string) {
  const response = await fetch(`${url}/startup-events`)
  expect(response.headers.get('content-type')).toContain('text/event-stream')
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const phases: string[] = []
  const updates: StartupEvent[] = []
  const listeners = new Set<(update: StartupEvent) => void>()
  const reading = (async () => {
    let buffer = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) return
      buffer += decoder.decode(value, { stream: true })
      const events = buffer.split('\n\n')
      buffer = events.pop()!
      for (const event of events) {
        const update: StartupEvent = JSON.parse(event.slice('data: '.length))
        phases.push(update.phase)
        updates.push(update)
        for (const listener of listeners) listener(update)
      }
    }
  })()
  return {
    phases,
    updates,
    async waitFor(matching: string | ((update: StartupEvent) => boolean)) {
      const matches = typeof matching === 'string' ? (update: StartupEvent) => update.phase === matching : matching
      const observed = updates.find(matches)
      if (observed) return observed
      return await new Promise<StartupEvent>(resolve => {
        const listener = (update: StartupEvent) => {
          if (!matches(update)) return
          listeners.delete(listener)
          resolve(update)
        }
        listeners.add(listener)
      })
    },
    async close() { await reader.cancel(); await reading },
  }
}

async function worldNamed(response: Response, name: string) {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) throw new Error('World events ended before the source update')
      buffer += decoder.decode(value, { stream: true })
      const events = buffer.split('\n\n')
      buffer = events.pop()!
      for (const event of events) {
        if (!event.startsWith('event: world\n')) continue
        const { world } = JSON.parse(event.slice(event.indexOf('data: ') + 'data: '.length))
        if (world.elements.some((element: { title: string }) => element.title === name)) return
      }
    }
  } finally {
    await reader.cancel()
  }
}

for (const findsComponents of [true, false]) {
  test.concurrent(`web startup tracks active scanners before opening a map with ${findsComponents ? 'components' : 'no components'}`, async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'groma-startup-'))
    const scanning = Promise.withResolvers<void>()
    const companionScanning = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    const releaseCompanion = Promise.withResolvers<void>()
    const listening = Promise.withResolvers<string>()
    let scans = 0
    const gate = Bun.serve({ port: 0, async fetch(request) {
      if (new URL(request.url).pathname === '/companion') {
        companionScanning.resolve()
        await releaseCompanion.promise
      } else {
        scans++
        scanning.resolve()
        await release.promise
      }
      return new Response(null, { status: 204 })
    } })
    let opening: ReturnType<typeof startWebViewer> | undefined
    let progress: Awaited<ReturnType<typeof startupEvents>> | undefined
    let lateProgress: Awaited<ReturnType<typeof startupEvents>> | undefined
    try {
      await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
      const git = Bun.spawn(['git', 'init', '--quiet', root], { stdout: 'ignore', stderr: 'pipe' })
      expect(await git.exited).toBe(0)
      await mkdir(path.join(root, 'plugin'))
      await writeFile(path.join(root, 'source.fixture'), 'Fixture')
      await writeFile(path.join(root, 'plugin/package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0',
        groma: { scanner: { id: 'fixture', entry: './index.ts', include: ['**/*.fixture'] } } }))
      await writeFile(path.join(root, 'plugin/index.ts'), `export default {
        id: 'fixture', async scan(root) {
          await fetch('http://localhost:${gate.port}')
          if (${!findsComponents}) return undefined
          const files = await Array.fromAsync(new Bun.Glob('*.fixture').scan({ cwd: root }))
          return { scanner: { id: 'fixture', technology: 'fixture', engine: 'fixture', engineVersion: '1' }, diagnostics: [],
            roots: [{ id: 'root', name: 'Fixture', kind: 'package', file: 'package.json' }],
            files: files.map(file => ({ file, roots: ['root'], symbols: [{ id: 'entry', kind: 'function', name: 'entry' }] })) }
        }
      }`)
      await mkdir(path.join(root, 'companion'))
      await writeFile(path.join(root, 'companion/package.json'), JSON.stringify({ name: 'companion', version: '1.0.0',
        groma: { scanner: { id: 'companion', entry: './index.ts', include: ['**/*.companion'] } } }))
      await writeFile(path.join(root, 'companion/index.ts'), `export default {
        id: 'companion', async scan() {
          await fetch('http://localhost:${gate.port}/companion')
          if (${findsComponents}) throw new Error('Fixture scanner failure')
          return undefined
        }
      }`)
      await writeGromaConfig(root, { scanners: [
        { id: 'fixture', source: './plugin', include: ['**/*.fixture'] }, { id: 'companion', source: './companion', include: ['**/*.companion'] },
      ], workSources: [] })
      opening = startWebViewer(root, { port: 0, scan: true, workSource: emptyWorkSource(), onListening: ({ url }) => listening.resolve(url) })
      const url = await listening.promise
      await Promise.all([scanning.promise, companionScanning.promise])
      progress = await startupEvents(url)
      const active = await progress.waitFor('scanning')
      expect(active.scanners?.toSorted()).toEqual(['companion', 'fixture'])
      expect(active.scannerNames?.toSorted()).toEqual(['Companion', 'Fixture'])
      releaseCompanion.resolve()
      const remaining = await progress.waitFor(update => update.phase === 'scanning' && update.scanners?.length === 1)
      expect(remaining.scanners).toEqual(['fixture'])
      expect(remaining.scannerNames).toEqual(['Fixture'])
      lateProgress = await startupEvents(url)
      const replayed = await lateProgress.waitFor('scanning')
      expect(replayed.scanners).toEqual(['fixture'])
      expect(replayed.scannerNames).toEqual(['Fixture'])
      await lateProgress.close()
      lateProgress = undefined
      expect(progress.phases).not.toContain('preparing-map')
      expect(progress.phases).not.toContain('opening-map')
      const loading = await (await fetch(url)).text()
      let loadingScanners = ''
      await new HTMLRewriter().on('[data-scanners]', {
        text(chunk) { loadingScanners += chunk.text },
      }).transform(new Response(loading)).text()
      expect(loadingScanners).toContain('Fixture')
      expect(loadingScanners).not.toContain('Companion')
      expect(loading).toContain('aria-busy="true"')
      expect(loading).not.toContain('id="empty"')
      expect(loading).not.toContain('id="world"')
      release.resolve()
      const viewer = await opening
      await progress.waitFor('opening-map')
      const afterScan = progress.phases.slice(progress.phases.lastIndexOf('scanning') + 1)
      expect(afterScan).toEqual(findsComponents
        ? ['preparing-scanners', 'updating-architecture', 'loading-architecture', 'preparing-map', 'opening-map']
        : ['preparing-scanners', 'loading-architecture', 'preparing-map', 'opening-map'])
      expect(progress.updates.filter(update => update.phase !== 'scanning').every(update => !update.scanners?.length)).toBe(true)
      expect(progress.phases.filter(phase => phase === 'preparing-map')).toHaveLength(1)
      expect((await fetch(`${viewer.url}/ready`)).status).toBe(204)
      const { world } = await (await fetch(`${viewer.url}/world.json`)).json()
      expect(world.elements.some((element: { kind: string }) => element.kind === 'component')).toBe(findsComponents)
      if (findsComponents) {
        const updated = worldNamed(await fetch(`${viewer.url}/events`), 'Updated')
        await writeFile(path.join(root, 'updated.fixture'), 'function updated() {}')
        await updated
        await progress.close()
        progress = undefined
        await viewer.close()
        const previousScans = scans
        opening = startWebViewer(root, { port: 0, scan: false, workSource: emptyWorkSource() })
        const savedViewer = await opening
        const saved = await (await fetch(`${savedViewer.url}/world.json`)).json()
        expect(saved.world.elements.some((element: { title: string }) => element.title === 'Updated')).toBe(true)
        expect(scans).toBe(previousScans)
      }
    } finally {
      release.resolve()
      releaseCompanion.resolve()
      await lateProgress?.close()
      await progress?.close()
      await (await opening)?.close()
      await gate.stop(true)
      await rm(root, { recursive: true, force: true })
    }
  })
}

test.concurrent('setup reports its real work, waits for initialization before plugin selection and sets up a chosen Backlog.md', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-setup-progress-'))
  const creating = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const backlog: string[] = []
  let viewer: Awaited<ReturnType<typeof startWebViewer>> | undefined
  let progress: Awaited<ReturnType<typeof startupEvents>> | undefined
  let initialize: Promise<Response> | undefined
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    await rm(path.join(root, 'groma'), { recursive: true })
    const git = Bun.spawn(['git', 'init', '--quiet', root], { stdout: 'ignore', stderr: 'pipe' })
    expect(await git.exited).toBe(0)
    viewer = await startWebViewer(root, {
      port: 0, workSource: emptyWorkSource(), initDependencies: {
        async gitInitialized() { creating.resolve(); await release.promise; return true },
        backlogAvailable: () => backlog.includes('add'),
        async addBacklog() {
          await writeGromaConfig(root, { scanners: [], workSources: [{ id: 'backlog', version: '1.0.0' }] })
          backlog.push('add')
        },
        async initializeBacklog() { backlog.push('initialize'); return true },
      },
    })
    const watching = startupEvents(viewer.url)
    initialize = fetch(`${viewer.url}/initialize`, {
      method: 'POST', redirect: 'manual', body: new URLSearchParams({ projectName: 'Example', directory: 'groma' }),
    })
    progress = await watching
    await creating.promise
    await progress.waitFor('creating-project')
    let ready = false
    const waiting = fetch(`${viewer.url}/ready`).then(response => { ready = true; return response })
    await fetch(viewer.url)
    expect(ready).toBe(false)
    release.resolve()
    expect((await initialize).status).toBe(303)
    expect((await waiting).status).toBe(204)
    await progress.waitFor('finding-scanners')
    expect((await loadProjectProfile(root))?.title).toBe('Example')
    expect((await readGromaConfig(root)).webHost).toBe('127.0.0.1')
    expect(await (await fetch(viewer.url)).text()).toContain('<h2>Tasks</h2>')
    const choice = new FormData()
    choice.set('workSource', 'backlog')
    const scan = await fetch(`${viewer.url}/plugins`, { method: 'POST', redirect: 'manual', body: choice })
    expect(scan.status).toBe(303)
    expect(backlog).toEqual(['add', 'initialize'])
    await progress.waitFor('opening-map')
    expect(progress.phases).not.toContain('installing-scanners')
    expect(progress.phases).not.toContain('scanning')
    expect(progress.phases).not.toContain('updating-architecture')
    const { world } = await (await fetch(`${viewer.url}/world.json`)).json()
    expect(world.elements).toEqual([])
  } finally {
    release.resolve()
    await initialize
    await progress?.close()
    await viewer?.close()
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('simultaneous scanner setup submissions share one initial scan and map', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-shared-setup-'))
  const scanning = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  let scans = 0
  const gate = Bun.serve({ port: 0, async fetch() {
    scans++
    scanning.resolve()
    await release.promise
    return new Response(null, { status: 204 })
  } })
  let viewer: Awaited<ReturnType<typeof startWebViewer>> | undefined
  let submissions: Promise<Response>[] = []
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    await rm(path.join(root, 'groma'), { recursive: true })
    expect(await Bun.spawn(['git', 'init', '--quiet', root]).exited).toBe(0)
    await mkdir(path.join(root, 'plugin'))
    await writeFile(path.join(root, 'source.fixture'), 'source')
    await writeFile(path.join(root, 'plugin/package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0',
      groma: { scanner: { id: 'fixture', entry: './index.ts', include: ['**/*.fixture'] } } }))
    await writeFile(path.join(root, 'plugin/index.ts'), `export default {
      id: 'fixture', async scan() {
        await fetch('http://localhost:${gate.port}')
        return { scanner: { id: 'fixture', technology: 'fixture', engine: 'fixture', engineVersion: '1' }, diagnostics: [],
          roots: [{ id: 'root', name: 'Fixture', kind: 'package' }],
          files: [{ file: 'source.fixture', roots: ['root'], symbols: [] }] }
      }
    }`)
    viewer = await startWebViewer(root, { port: 0, workSource: emptyWorkSource(), initDependencies: {
      gitInitialized: async () => true, backlogAvailable: () => false,
    } })
    const initialized = await fetch(`${viewer.url}/initialize`, {
      method: 'POST', redirect: 'manual', body: new URLSearchParams({ projectName: 'Example', directory: 'groma' }),
    })
    expect(initialized.status).toBe(303)
    await writeGromaConfig(root, { scanners: [{ id: 'fixture', source: './plugin', include: ['**/*.fixture'] }], workSources: [] })
    submissions = [0, 1].map(() => fetch(`${viewer!.url}/plugins`, {
      method: 'POST', redirect: 'manual', body: new FormData(),
    }))
    await scanning.promise
    let ready = false
    const waiting = fetch(`${viewer.url}/ready`).then(response => { ready = true; return response })
    await fetch(viewer.url)
    expect(ready).toBe(false)
    release.resolve()
    const responses = await Promise.all(submissions)
    expect(responses.map(response => response.status)).toEqual([303, 303])
    expect(scans).toBe(1)
    expect((await waiting).status).toBe(204)
    const { world } = await (await fetch(`${viewer.url}/world.json`)).json()
    expect(world.elements.some((element: { code: { file: string }[] }) => element.code.some(code => code.file === 'source.fixture'))).toBe(true)
  } finally {
    release.resolve()
    await Promise.allSettled(submissions)
    await viewer?.close()
    await gate.stop(true)
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('startup does not report scanning when every selected source is excluded', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-excluded-startup-'))
  let session: Awaited<ReturnType<typeof createScannerSession>> | undefined
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    await mkdir(path.join(root, 'plugin'))
    await writeFile(path.join(root, 'source.fixture'), 'source')
    await writeFile(path.join(root, 'plugin/package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0',
      groma: { scanner: { id: 'fixture', entry: './index.ts', include: ['**/*.fixture'] } } }))
    await writeFile(path.join(root, 'plugin/index.ts'), `export default {
      id: 'fixture',
      async scan() { throw new Error('Excluded sources must not be scanned') },
    }`)
    expect(await Bun.spawn(['git', 'init', '--quiet', root]).exited).toBe(0)
    await writeGromaConfig(root, { scanners: [{ id: 'fixture', source: './plugin', include: ['**/*.fixture'] }], exclude: ['*.fixture'], workSources: [] })
    const phases: string[] = []
    session = await createScannerSession(root, { scan: true, onProgress: update => phases.push(update.phase) })
    await session.ready
    expect(phases).toEqual(['preparing-scanners'])
  } finally {
    await session?.close()
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('a missing plugin opens the restore view, and proceeding without it opens a map that refuses writes', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-restore-startup-'))
  let viewer: Awaited<ReturnType<typeof startWebViewer>> | undefined
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/flows'), root, { recursive: true })
    expect(await Bun.spawn(['git', 'init', '--quiet', root]).exited).toBe(0)
    // The listed local scanner directory does not exist on this computer, and restoring cannot bring it back.
    await writeGromaConfig(root, { scanners: [{ id: 'fixture', source: './plugin', include: ['**/*.fixture'] }], workSources: [] })
    viewer = await startWebViewer(root, { port: 0, workSource: emptyWorkSource() })
    expect(await (await fetch(viewer.url)).text()).toContain('data-plugin="fixture" data-state="missing"')
    await fetch(`${viewer.url}/restore`, { method: 'POST', redirect: 'manual' })
    expect(await (await fetch(viewer.url)).text()).toMatch(/data-plugin="fixture" data-state="failed">.*data-message>[^<]+</)
    expect((await fetch(`${viewer.url}/proceed`, { method: 'POST', redirect: 'manual' })).status).toBe(303)
    expect((await fetch(`${viewer.url}/world.json`)).ok).toBe(true)
    expect((await fetch(`${viewer.url}/add`, { method: 'POST', body: '{}' })).status).toBe(403)
  } finally {
    await viewer?.close()
    await rm(root, { recursive: true, force: true })
  }
})

/** An address other computers use for this one. A server that listens on loopback only cannot be reached through it. */
const networkAddress = Object.values(os.networkInterfaces()).flat()
  .find(address => address?.family === 'IPv4' && !address.internal)?.address

/**
 * Starts the map for a project and reports who it serves: the host of the address it gives, whether that address opens
 * it, and whether the network address does.
 */
async function served(root: string, hostOption?: string): Promise<{ host: string; opens: boolean; throughNetwork: boolean; warned: boolean }> {
  let warning: string | undefined
  const viewer = await startWebViewer(root, {
    port: 0, host: hostOption, workSource: emptyWorkSource(), onListening: listening => { warning = listening.networkWarning },
  })
  try {
    const answers = (origin: string) => fetch(`${origin}/ready`).then(response => response.ok, () => false)
    return {
      host: new URL(viewer.url).hostname,
      opens: await answers(viewer.url),
      throughNetwork: await answers(`http://${networkAddress}:${new URL(viewer.url).port}`),
      warned: warning !== undefined,
    }
  } finally {
    await viewer.close()
  }
}

// Without a network address there is no second way in to try.
test.skipIf(networkAddress === undefined).concurrent('the map is served to this computer only until config.json sets a network webHost, which starts with a warning', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-web-host-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    expect(await served(root)).toEqual({ host: '127.0.0.1', opens: true, throughNetwork: false, warned: false })
    await writeGromaConfig(root, { scanners: [], workSources: [], webHost: '0.0.0.0' })
    expect(await served(root)).toEqual({ host: '127.0.0.1', opens: true, throughNetwork: true, warned: true })
    const address = networkAddress!
    await writeGromaConfig(root, { scanners: [], workSources: [], webHost: address })
    expect(await served(root)).toEqual({ host: address, opens: true, throughNetwork: true, warned: true })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.skipIf(networkAddress === undefined).concurrent('--host decides over webHost for one start and leaves config.json unchanged', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-web-host-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    await writeGromaConfig(root, { scanners: [], workSources: [], webHost: '0.0.0.0' })
    expect(await served(root, '127.0.0.1')).toEqual({ host: '127.0.0.1', opens: true, throughNetwork: false, warned: false })
    expect((await readGromaConfig(root)).webHost).toBe('0.0.0.0')
    await writeGromaConfig(root, { scanners: [], workSources: [], webHost: '127.0.0.1' })
    expect(await served(root, '0.0.0.0')).toEqual({ host: '127.0.0.1', opens: true, throughNetwork: true, warned: true })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('an empty --host is refused, because it would serve every network address', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-web-host-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    await expect(served(root, '')).rejects.toThrow('--host')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('a webHost this computer cannot listen on is reported as the host, not as an occupied port', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-web-host-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
    // An address reserved for documentation, which no computer has.
    await writeGromaConfig(root, { scanners: [], workSources: [], webHost: '203.0.113.7' })
    const failure = await startWebViewer(root, { port: 0, workSource: emptyWorkSource() })
      .then(viewer => viewer.close(), (error: NodeJS.ErrnoException) => error)
    expect(failure?.message).toContain('webHost')
    expect(failure?.code).not.toBe('EADDRINUSE')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
