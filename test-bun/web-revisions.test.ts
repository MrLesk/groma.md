import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { EMPTY_WORK_SNAPSHOT } from '@groma/work-source'
import { addThing } from '../src/add.ts'
import { addRelation } from '../src/relation.ts'
import { createWebMapSession } from '../src/viewers/web/map-session.ts'
import type { WebPayload, WebRevision } from '../src/viewers/web/payload.ts'
import { listGromaRevisions } from '../src/history/revisions.ts'
import { readTaskDiff } from '../src/viewers/source/diff.ts'
import { withFixture } from './helpers.ts'

function gitIn(root: string) {
  return (...args: string[]) => execFileSync('git', [
    '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args,
  ], { cwd: root, encoding: 'utf8' }).trim()
}

test.concurrent('a completed task opens its squash commit even after similarly titled changes', async () => {
  await withFixture(path.resolve(import.meta.dir, '../test/fixtures/source-view'), async root => {
    const git = gitIn(root)
    const file = 'src/orders.ts'
    git('init', '--quiet')
    git('add', '.')
    git('commit', '-qm', 'Initial map')
    await writeFile(path.join(root, file), 'first\n')
    git('commit', '-qam', 'TASK-1 - Start orders')
    const base = git('rev-parse', 'HEAD')
    await writeFile(path.join(root, file), 'second\n')
    git('commit', '-qam', 'TASK-2 - Update orders (#42)')
    const revision = git('rev-parse', 'HEAD')
    await writeFile(path.join(root, file), 'third\n')
    git('commit', '-qam', 'TASK-2 - Update orders again (#43)')
    git('commit', '--allow-empty', '-qm', 'TASK-3 - Retry (#later)')

    function diff(id: string, title: string) {
      const item = {
        id, title, status: 'Done', assignees: [], references: [], modifiedFiles: [file],
        acceptanceCriteriaCount: 0, acceptanceCriteriaCompleted: 0, updatedAt: '',
      }
      return readTaskDiff(root, item, { statuses: ['Doing', 'Done'], defaultStatus: 'Doing', items: [item] })
    }
    expect(await diff('TASK-2', 'Update orders')).toMatchObject({
      source: { base, revision },
      files: [{ file, status: 'modified', additions: 1, deletions: 1 }],
    })
    expect((await diff('TASK-1', 'Start orders')).source.revision).toBe(base)
    await expect(diff('TASK-3', 'Retry')).rejects.toThrow('TASK-3')
  })
})

test.concurrent('web history includes source-only commits and reads the selected snapshot without changing checkout', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-web-revisions-'))
  const git = gitIn(root)
  let session: Awaited<ReturnType<typeof createWebMapSession>> | undefined
  try {
    git('init', '--quiet')
    git('config', 'core.autocrlf', 'false')
    await writeFile(path.join(root, 'README.md'), 'No architecture yet')
    git('add', '.')
    git('commit', '--quiet', '-m', 'Before architecture')
    const unsupported = git('rev-parse', 'HEAD')
    await cp(path.resolve(import.meta.dir, '../test/fixtures/source-view'), root, { recursive: true })
    // The actor's document has a file name outside ASCII, and its relationship links to that document by name.
    const actor = await addThing(root, { thing: 'actor', name: 'Säkerhetsoperatör', overview: 'Reviews orders.' })
    await addRelation(root, { source: actor, target: 'orders', description: 'Reviews orders', technology: 'Browser' })
    git('add', '.')
    git('commit', '--quiet', '-m', 'Architecture snapshot')
    const before = git('rev-parse', 'HEAD')
    const original = await readFile(path.join(root, 'src/orders.ts'), 'utf8')
    const source = 'export const receipt = "changed source"\n'
    await writeFile(path.join(root, 'src/orders.ts'), source)
    git('add', '.')
    git('commit', '--quiet', '-m', 'Source-only receipt update', '-m', 'The architecture is unchanged.')
    const after = git('rev-parse', 'HEAD')
    // From here Git converts line endings in every checkout. A revision must still hold the committed bytes.
    git('config', 'core.autocrlf', 'true')
    const terminalHistory = await listGromaRevisions(root)
    expect(terminalHistory.map(revision => revision.id)).toEqual([before])
    expect(terminalHistory[0]?.compatible).toBe(true)
    session = await createWebMapSession(root, { scan: false, workSource: {
      async read() { return EMPTY_WORK_SNAPSHOT },
      async readItem() { throw new Error('No task') },
      watch() { return { close() {} } },
    } })
    const request = (url: string) => session!.fetch(new Request(`http://localhost${url}`))
    const revisions = await (await request('/revisions.json')).json() as WebRevision[]
    expect(revisions.map(revision => revision.id)).toEqual([after, before, unsupported])
    expect(revisions[0]?.body).toBe('The architecture is unchanged.')
    const selected = await (await request(`/world.json?revision=${before}`)).json() as WebPayload
    const component = selected.world.elements.find(element => element.kind === 'component')!
    expect(selected.revision?.id).toBe(before)
    expect(selected.work.items).toEqual([])
    const query = new URLSearchParams({ element: component.representationId, file: 'src/orders.ts' })
    const oldSource = await (await request(`/source.json?${query}&revision=${before}`)).json()
    const newSource = await (await request(`/source.json?${query}&revision=${after}`)).json()
    expect(oldSource.source).toBe(original)
    expect(newSource.source).toBe(source)
    expect((await request(`/world.json?revision=${unsupported}`)).status).toBe(422)
    const comparison = await (await request(`/world.json?from=${before}&revision=${after}`)).json() as WebPayload
    expect(comparison.comparison?.from?.id).toBe(before)
    expect(comparison.comparison?.components[component.id]?.status).toBe('modified')
    // A request naming the newer commit as the start opens the same comparison, from the older commit.
    const reversed = await (await request(`/world.json?from=${after}&revision=${before}`)).json() as WebPayload
    expect([reversed.comparison?.from?.id, reversed.revision?.id]).toEqual([before, after])
    expect(comparison.work.items).toEqual([])
    const pairedSource = await (await request(`/source.json?${query}&from=${before}&revision=${after}`)).json()
    expect(pairedSource.source).toBe(source)
    expect((await request(`/world.json?from=${after}&revision=${after}`)).status).toBe(400)
    expect(git('rev-parse', 'HEAD')).toBe(after)
    expect(git('status', '--porcelain')).toBe('')
    const reader = (await request('/events')).body!.getReader()
    try {
      await reader.read()
      await writeFile(path.join(root, 'src/orders.ts'), 'export const receipt = "live change"\n')
      let event = ''
      while (!event.startsWith('event: world')) {
        event = new TextDecoder().decode((await reader.read()).value)
      }
      const live = await (await request(`/world.json?from=${after}`)).json() as WebPayload
      expect(live.revision).toBeNull()
      expect(live.comparison?.components[component.id]?.status).toBe('modified')
      expect(live.generation).toBeGreaterThan(selected.generation)
    } finally { await reader.cancel() }
  } finally {
    await session?.close()
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('superproject history expands submodule gitlinks and stays disabled for untracked sibling mounts', async () => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), 'groma-super-revisions-'))
  const runGit = (cwd: string, ...args: string[]) => execFileSync(
    'git',
    ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', '-c', 'protocol.file.allow=always', ...args],
    { cwd, encoding: 'utf8' },
  ).trim()
  let subSession: Awaited<ReturnType<typeof createWebMapSession>> | undefined
  let looseSession: Awaited<ReturnType<typeof createWebMapSession>> | undefined
  const stubWork = {
    async read() { return EMPTY_WORK_SNAPSHOT },
    async readItem() { throw new Error('No task') },
    watch() { return { close() {} } },
  }
  try {
    const apiOrigin = path.join(workspace, 'api-origin')
    await cp(path.resolve(import.meta.dir, '../test/fixtures/source-view'), apiOrigin, { recursive: true })
    runGit(apiOrigin, 'init', '--quiet')
    runGit(apiOrigin, 'config', 'core.autocrlf', 'false')
    const initialSource = await readFile(path.join(apiOrigin, 'src/orders.ts'), 'utf8')
    runGit(apiOrigin, 'add', '.')
    runGit(apiOrigin, 'commit', '--quiet', '-m', 'Initial api service')

    const superRoot = path.join(workspace, 'super')
    await cp(path.resolve(import.meta.dir, '../test/fixtures/source-view'), superRoot, { recursive: true })
    runGit(superRoot, 'init', '--quiet')
    runGit(superRoot, 'config', 'core.autocrlf', 'false')
    runGit(superRoot, 'submodule', 'add', '--quiet', apiOrigin, 'services/api')
    await writeFile(
      path.join(superRoot, 'groma/config.json'),
      `${JSON.stringify({ projects: ['./services/api'] }, null, 2)}\n`,
    )
    runGit(superRoot, 'add', '.')
    runGit(superRoot, 'commit', '--quiet', '-m', 'Mount api submodule')
    const firstSuper = runGit(superRoot, 'rev-parse', 'HEAD')

    const bumpedSource = 'export const ordersVersion = 2\n'
    const checkedOutApi = path.join(superRoot, 'services/api')
    await writeFile(path.join(checkedOutApi, 'src/orders.ts'), bumpedSource)
    runGit(checkedOutApi, 'add', '.')
    runGit(checkedOutApi, 'commit', '--quiet', '-m', 'Orders v2 in submodule')
    runGit(superRoot, 'add', 'services/api')
    runGit(superRoot, 'commit', '--quiet', '-m', 'Bump api submodule gitlink')
    const secondSuper = runGit(superRoot, 'rev-parse', 'HEAD')

    const tuiRevisions = await listGromaRevisions(superRoot)
    expect(tuiRevisions.map(item => item.id)).toEqual([secondSuper, firstSuper])
    expect(tuiRevisions.every(item => item.compatible)).toBe(true)

    subSession = await createWebMapSession(superRoot, { scan: false, workSource: stubWork })
    const request = (url: string) => subSession!.fetch(new Request(`http://localhost${url}`))
    const revisions = await (await request('/revisions.json')).json() as WebRevision[]
    expect(revisions.map(item => item.id)).toEqual([secondSuper, firstSuper])

    const apiQuery = new URLSearchParams({ element: 'api::orders', file: 'api/src/orders.ts' })
    const sourceBefore = await (await request(`/source.json?${apiQuery}&revision=${firstSuper}`)).json()
    const sourceAfter = await (await request(`/source.json?${apiQuery}&revision=${secondSuper}`)).json()
    expect(sourceBefore.source).toBe(initialSource)
    expect(sourceAfter.source).toBe(bumpedSource)
    expect((await request(`/code.json?element=api::orders&revision=${secondSuper}`)).status).toBe(200)

    const diffPayload = await (await request(`/world.json?from=${firstSuper}&revision=${secondSuper}`)).json() as WebPayload
    expect(diffPayload.comparison?.components['api::orders']?.status).toBe('modified')

    // A loose superproject referencing an untracked sibling repository keeps root history disabled.
    const looseRoot = path.join(workspace, 'loose-hub')
    await cp(path.resolve(import.meta.dir, '../test/fixtures/source-view'), looseRoot, { recursive: true })
    await writeFile(
      path.join(looseRoot, 'groma/config.json'),
      `${JSON.stringify({ projects: ['../api-origin'] }, null, 2)}\n`,
    )
    runGit(looseRoot, 'init', '--quiet')
    runGit(looseRoot, 'add', '.')
    runGit(looseRoot, 'commit', '--quiet', '-m', 'Loose polyrepo hub')
    expect(await listGromaRevisions(looseRoot)).toEqual([])
    looseSession = await createWebMapSession(looseRoot, { scan: false, workSource: stubWork })
    const looseRevisions = await (await looseSession.fetch(new Request('http://localhost/revisions.json'))).json()
    expect(looseRevisions).toEqual([])
  } finally {
    await subSession?.close()
    await looseSession?.close()
    await rm(workspace, { recursive: true, force: true })
  }
})
