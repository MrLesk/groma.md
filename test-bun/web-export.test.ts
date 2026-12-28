import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { cp, mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { writes } from '../src/authoring.ts'
import { exportWebViewer, type WebExportOptions } from '../src/viewers/web/export.ts'
import { createWebDataSource, openWebBoot } from '../src/viewers/web/data.ts'
import type { WebBootPayload } from '../src/viewers/web/payload.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/source-view')
async function publish(root: string, options: WebExportOptions = {}): Promise<WebBootPayload> {
  const output = path.join(root, 'site')
  await (await exportWebViewer(root, output, options)).close()
  let json = ''
  await new HTMLRewriter().on('script#world', { text(chunk) { json += chunk.text } })
    .transform(new Response(await readFile(path.join(output, 'index.html'), 'utf8'))).text()
  return JSON.parse(json)
}

function expectNoWork(payload: WebBootPayload): void {
  expect(payload.work.items).toEqual([])
  expect(payload.pins).toEqual([])
  expect(payload.delivery.kind).toBe('published')
  if (payload.delivery.kind !== 'published') return
  for (const view of payload.delivery.views) {
    expect(view.payload.work.items).toEqual([])
    expect(view.payload.pins).toEqual([])
    expect(Object.keys(view.reads).sort()).toEqual(['code', 'sources'])
  }
}

test.concurrent('working-tree export retains uncommitted source and contains one task-free snapshot', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-export-tree-'))
  try {
    await cp(fixture, root, { recursive: true })
    await writeFile(path.join(root, 'src/orders.ts'), 'export const uncommitted = true\n')
    await mkdir(path.join(root, 'backlog', 'tasks'), { recursive: true })
    await writeFile(path.join(root, 'backlog', 'tasks', 'task-1.md'), 'Private task text must stay outside the export')
    const boot = await publish(root)
    expectNoWork(boot)
    expect(boot.revision).toBeNull()
    expect(boot.revisions).toEqual([])
    expect(boot.delivery.kind === 'published' && boot.delivery.views.length).toBe(1)
    expect(JSON.stringify(boot)).not.toContain('Private task text')
    const data = createWebDataSource(boot)
    expect((await data.readSource('orders', 'src/orders.ts')).source).toContain('uncommitted')
    await expect(data.readTask('TASK-1')).rejects.toThrow()
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a filtered export publishes neither an excluded component nor its source text', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-export-filter-'))
  try {
    await cp(fixture, root, { recursive: true })
    await writeFile(path.join(root, 'src/orders.ts'), 'export const internalOnly = true\n')
    await writes.edit(root, { id: 'orders', addTags: 'internal' })
    const boot = await publish(root, { filter: { focused: [], match: 'any', excluded: ['internal'] } })
    expect(boot.world.elements.map(element => element.id).sort()).toEqual(['api', 'shop'])
    expect(JSON.stringify(boot)).not.toContain('internalOnly')
    // A filter that leaves nothing fails and writes nothing: no directory, no half-written site.
    const unwritten = path.join(root, 'unwritten-site')
    await expect(exportWebViewer(root, unwritten, { filter: { focused: ['internal'], match: 'any', excluded: ['internal'] } })).rejects.toThrow('leaves no element')
    // A tag nothing carries is most likely mistyped: the export stops and names it, so a wrong exclude publishes nothing.
    await expect(exportWebViewer(root, unwritten, { filter: { focused: [], match: 'any', excluded: ['intrenal'] } })).rejects.toThrow('nothing carries: intrenal')
    expect(existsSync(unwritten)).toBe(false)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a filtered comparison publishes no source from the commit that excludes a component', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-export-filter-commits-'))
  const git = async (...args: string[]) => {
    const process = Bun.spawn(['git', ...args], { cwd: root, stdout: 'pipe', stderr: 'pipe' })
    const output = await new Response(process.stdout).text()
    expect(await process.exited).toBe(0)
    return output.trim()
  }
  const commit = async (message: string) => {
    await git('add', '.')
    await git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '--quiet', '-m', message)
    return git('rev-parse', 'HEAD')
  }
  try {
    await cp(fixture, root, { recursive: true })
    await git('init', '--quiet')
    const published = await commit('Public orders')
    await writes.edit(root, { id: 'orders', addTags: 'internal' })
    await writeFile(path.join(root, 'src/orders.ts'), 'export const internalOnly = true\n')
    const internal = await commit('Orders become internal')
    const boot = await publish(root, { from: published, revision: internal, filter: { focused: [], match: 'any', excluded: ['internal'] } })
    expect(boot.comparison?.components.orders?.status).toBe('removed')
    expect(JSON.stringify(boot)).not.toContain('internalOnly')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('commit export and its one older-to-newer comparison use only bundled commits independently of checkout', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-export-commits-'))
  const git = async (...args: string[]) => {
    const process = Bun.spawn(['git', ...args], { cwd: root, stdout: 'pipe', stderr: 'pipe' })
    const output = await new Response(process.stdout).text()
    expect(await process.exited).toBe(0)
    return output.trim()
  }
  try {
    await cp(fixture, root, { recursive: true })
    await git('init', '--quiet')
    await git('config', 'core.autocrlf', 'false')
    await git('add', '.')
    await git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '--quiet', '-m', 'Record orders')
    const before = await git('rev-parse', 'HEAD')
    const oldSource = await readFile(path.join(root, 'src/orders.ts'), 'utf8')
    const newSource = oldSource.replace('return lines', 'return lines + 1')
    await writeFile(path.join(root, 'src/orders.ts'), newSource)
    await git('add', '.')
    await git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '--quiet', '-m', 'Include delivery', '-m', 'Count the delivery line.')
    const after = await git('rev-parse', 'HEAD')
    await git('checkout', '--quiet', before)
    await writeFile(path.join(root, 'src/orders.ts'), 'export const localOnly = true\n')
    const single = await publish(root, { revision: after })
    expectNoWork(single)
    expect(single.revision).toMatchObject({ id: after, subject: 'Include delivery', body: 'Count the delivery line.' })
    expect(single.revisions.map(item => item.id)).toEqual([after])
    expect((await createWebDataSource(single).readSource('orders', 'src/orders.ts', after)).source).toBe(newSource)

    // Naming the newer commit as the start still exports one comparison, from the older commit to the newer.
    const boot = await publish(root, { from: after, revision: before })
    expectNoWork(boot)
    expect(boot.comparison?.from?.id).toBe(before)
    expect(boot.revision?.id).toBe(after)
    expect(boot.revisions.map(item => item.id)).toEqual([after, before])
    expect(boot.delivery.kind === 'published' && boot.delivery.views.length).toBe(3)
    expect(boot.comparison?.components.orders).toMatchObject({ status: 'modified', files: [{ status: 'modified', additions: 1, deletions: 1 }] })
    const data = createWebDataSource(boot)
    expect((await data.readWorld(after)).comparison).toBeUndefined()
    expect((await data.readSource('orders', 'src/orders.ts', before)).source).toBe(oldSource)
    const opened = openWebBoot(boot, { search: `?revision=${before}` })
    expect(opened.comparison).toBeUndefined()
    expect(opened.revision?.id).toBe(before)
    await expect(data.readWorld()).rejects.toThrow()
    await expect(data.readWorld('unbundled')).rejects.toThrow()
    expect(await git('rev-parse', 'HEAD')).toBe(before)
    expect(await readFile(path.join(root, 'src/orders.ts'), 'utf8')).toContain('localOnly')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('superproject export reads slice-prefixed sources and compares multi-repo <project>=<commit> tuples', async () => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), 'groma-export-super-'))
  const gitIn = async (cwd: string, ...args: string[]) => {
    const process = Bun.spawn(
      ['git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args],
      { cwd, stdout: 'pipe', stderr: 'pipe' },
    )
    const output = await new Response(process.stdout).text()
    expect(await process.exited).toBe(0)
    return output.trim()
  }
  const commitAll = async (cwd: string, message: string) => {
    await gitIn(cwd, 'add', '.')
    await gitIn(cwd, 'commit', '--quiet', '-m', message)
    return gitIn(cwd, 'rev-parse', 'HEAD')
  }
  try {
    const first = path.join(workspace, 'first')
    const second = path.join(workspace, 'second')
    const hub = path.join(workspace, 'hub')
    await cp(fixture, first, { recursive: true })
    await cp(fixture, second, { recursive: true })
    await mkdir(path.join(hub, 'groma'), { recursive: true })
    await writeFile(
      path.join(hub, 'groma/config.json'),
      `${JSON.stringify({ projects: ['../first', '../second'] }, null, 2)}\n`,
    )

    const firstBeforeSource = await readFile(path.join(first, 'src/orders.ts'), 'utf8')
    const [firstBefore, secondBefore, hubBefore] = await Promise.all([
      (async () => { await gitIn(first, 'init', '--quiet'); await gitIn(first, 'config', 'core.autocrlf', 'false'); return commitAll(first, 'First v1') })(),
      (async () => { await gitIn(second, 'init', '--quiet'); await gitIn(second, 'config', 'core.autocrlf', 'false'); return commitAll(second, 'Second v1') })(),
      (async () => { await gitIn(hub, 'init', '--quiet'); await gitIn(hub, 'config', 'core.autocrlf', 'false'); return commitAll(hub, 'Hub v1') })(),
    ])

    // Working-tree export on a superproject resolves slice-prefixed source files.
    const liveExport = await publish(hub)
    expectNoWork(liveExport)
    const liveData = createWebDataSource(liveExport)
    expect((await liveData.readSource('first::orders', 'first/src/orders.ts')).source).toBe(firstBeforeSource)

    // Independent sibling repositories reject bare single-commit --revision flags with clear guidance.
    await expect(exportWebViewer(hub, path.join(workspace, 'bad-site'), { revision: 'HEAD' }))
      .rejects.toThrow('<project>=<commit>')

    // Advance first, second, and cross-repo relationships in hub.
    const firstAfterSource = 'export const firstOrdersV2 = true\n'
    await writeFile(path.join(first, 'src/orders.ts'), firstAfterSource)
    const firstAfter = await commitAll(first, 'First v2')

    await writeFile(path.join(second, 'src/orders.ts'), 'export const secondOrdersV2 = true\n')
    const secondAfter = await commitAll(second, 'Second v2')

    await writes.add(hub, {
      thing: 'relation',
      name: 'first/src/orders.ts',
      relation: 'second/src/orders.ts',
      description: 'Forwards order batch',
      technology: 'HTTPS',
    })
    const hubAfter = await commitAll(hub, 'Hub cross-repo relation')

    // Export unified multi-repo comparison using comma-separated and repeatable <project>=<commit> specs.
    const boot = await publish(hub, {
      from: `root=${hubBefore},first=${firstBefore},second=${secondBefore}`,
      revision: [`root=${hubAfter}`, `first=${firstAfter}`, `second=${secondAfter}`],
    })
    expectNoWork(boot)
    expect(boot.revision?.id).toMatch(/^[a-f0-9]{40}$/)
    expect(boot.comparison?.from?.id).toMatch(/^[a-f0-9]{40}$/)
    expect(boot.revision?.body).toContain('first:')
    expect(boot.revision?.body).toContain('second:')
    expect(boot.comparison?.components['first::orders']?.status).toBe('modified')
    expect(boot.comparison?.components['second::orders']?.status).toBe('modified')
    expect(Object.values(boot.comparison?.relationships ?? {})).toContain('added')

    const comparedData = createWebDataSource(boot)
    expect((await comparedData.readSource('first::orders', 'first/src/orders.ts', boot.comparison!.from!.id)).source)
      .toBe(firstBeforeSource)
    expect((await comparedData.readSource('first::orders', 'first/src/orders.ts', boot.revision!.id)).source)
      .toBe(firstAfterSource)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})
