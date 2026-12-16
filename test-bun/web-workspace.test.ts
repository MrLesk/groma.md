import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { EMPTY_WORK_SOURCE } from '@groma/work-source'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { architectureElementPath } from '../src/architecture-path.ts'
import { writes } from '../src/authoring.ts'
import { readGromaConfig } from '../src/config.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import { GromaFileSystem } from '../src/groma-filesystem.ts'
import { renderArchitectureDocument, writeDocument } from '../src/markdown-emitter.ts'
import { findGromaRoot, resolveProjectTree, selectMountedProject } from '../src/project-discovery.ts'
import { buildMarkdownRecords, lookupRecordMap } from '../src/viewers/web/markdown/context.ts'
import { autolinkTextNodes } from '../src/viewers/web/markdown/render-markdown.ts'
import { noSelection, retainLiveSelection, selectTask } from '../src/viewers/web/selection.ts'
import { readView, writeView } from '../src/viewers/web/url.ts'
import { createWebDataSource } from '../src/viewers/web/data.ts'
import { createWebMapSession } from '../src/viewers/web/map-session.ts'
import type { WebBootPayload, WebPayload } from '../src/viewers/web/payload.ts'
import { startWebViewer } from '../src/viewers/web/server.ts'
import { workSourceSession } from '../src/work/sources.ts'
import { elementWorkGroups, pinsOf, touchedElements } from '../src/work/pins.ts'
import { createSupergraphWorkSource } from '../src/work/supergraph-work.ts'

async function withWorkspaceFolder<T>(read: (folder: string) => Promise<T>): Promise<T> {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'groma-workspace-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/workspace'), folder, { recursive: true })
    return await read(folder)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

async function writeSuperConfig(folder: string, projects: readonly string[]): Promise<void> {
  await mkdir(path.join(folder, 'groma'), { recursive: true })
  await writeFile(path.join(folder, 'groma/config.json'), JSON.stringify({ projects }, null, 2))
}

async function addCodeComponent(
  repoRoot: string,
  containerId: string,
  componentId: string,
  name: string,
  relFile: string,
): Promise<void> {
  await mkdir(path.dirname(path.join(repoRoot, relFile)), { recursive: true })
  await writeFile(path.join(repoRoot, relFile), `export const ${componentId.replaceAll('-', '_')} = true\n`)
  const sysPath = architectureElementPath({ root: 'groma', kind: 'system', id: 'app' })
  const contPath = architectureElementPath({ root: 'groma', kind: 'container', id: containerId, parentSourceFilename: sysPath })
  await writeDocument(repoRoot, contPath, renderArchitectureDocument({
    id: containerId,
    kind: 'container',
    parent: 'app',
    name: containerId,
    overview: 'Service container.',
    status: 'stable',
  }))
  const compPath = architectureElementPath({ root: 'groma', kind: 'component', id: componentId, parentSourceFilename: contPath })
  await writeDocument(repoRoot, compPath, renderArchitectureDocument({
    id: componentId,
    kind: 'component',
    parent: containerId,
    name,
    overview: `${name} implementation.`,
    status: 'stable',
    code: [{ scanner: 'typescript', file: relFile }],
  }))
  await GromaFileSystem.open(repoRoot).refreshIndex()
}

test.concurrent('config.json projects resolves recursive trees, stops upward discovery at .git boundaries, and guards cycles and diamonds', async () => {
  await withWorkspaceFolder(async folder => {
    await expect((async () => {
      await writeSuperConfig(folder, [path.join(folder, 'first')])
      await readGromaConfig(folder)
    })()).rejects.toThrow('relative paths')

    await expect((async () => {
      await writeSuperConfig(folder, ['./first', './second/../first'])
      await readGromaConfig(folder)
    })()).rejects.toThrow('more than once')

    // Build a 2-level nested supergraph with a diamond reference to ./second and a cycle back to root.
    const domain = path.join(folder, 'commerce')
    await writeSuperConfig(domain, ['../first', '../second', '..'])
    await writeSuperConfig(folder, ['./commerce', './second'])

    const tree = await resolveProjectTree(folder)
    // Diamond ./second is instantiated once; cycle '..' is recorded as a non-fatal error node.
    expect(tree.architectureProjects.map(project => project.key)).toEqual(['first', 'second'])
    expect(selectMountedProject(tree, 'commerce/first').root).toContain('first')
    expect(selectMountedProject(tree, 'first').key).toBe('first')

    // Upward discovery from a subfolder inside `first` finds `first`, not `folder`.
    const nestedSrc = path.join(folder, 'first/src')
    await mkdir(nestedSrc, { recursive: true })
    expect(findGromaRoot(nestedSrc)).toBe(path.join(folder, 'first'))

    // Upward discovery from an uninitialized foreign git repo inside `folder` stops at its .git file/dir.
    const foreign = path.join(folder, 'vendor-sdk/lib')
    await mkdir(foreign, { recursive: true })
    await writeFile(path.join(folder, 'vendor-sdk/.git'), 'gitdir: ../.git/modules/vendor-sdk\n')
    expect(findGromaRoot(foreign)).toBeUndefined()
  })
})

test.concurrent('a combined task link and selection stay with the same project as local IDs overlap', async () => {
  await withWorkspaceFolder(async root => {
    await writeSuperConfig(root, ['./first', './second'])
    const world = await loadAnnotatedArchitecture(root)
    const active = new Set(['first'])
    const source = await createSupergraphWorkSource(await resolveProjectTree(root), async folder => ({
      ...EMPTY_WORK_SOURCE,
      async reconfigure() {},
      async read() {
        const project = path.basename(folder)
        const task = {
          id: 'TASK-1', title: project, status: 'To Do', assignees: [], updatedAt: '',
          references: ['app'], modifiedFiles: [], acceptanceCriteriaCount: 0, acceptanceCriteriaCompleted: 0,
        }
        return { statuses: ['To Do', 'Done'], defaultStatus: 'To Do', items: active.has(project) ? [task] : [] }
      },
    }))
    const initial = (await source.read()).items
    const [pin] = pinsOf(initial, world, 'Done')
    expect(pin).toMatchObject({ taskId: initial[0]!.id, taskLabel: 'TASK-1' })
    const selected = selectTask(initial[0]!.id)
    const url = new URL('http://localhost/')
    url.search = writeView({ ...readView(url, world, initial), selection: selected }, world, initial, url.pathname)
    const mention = lookupRecordMap(buildMarkdownRecords(world, initial)).get('TASK-1')
    expect(mention?.representationId).toBe(initial[0]!.id)

    active.add('second')
    const both = (await source.read()).items
    expect(pinsOf(both, world, 'Done').map(pin => pin.taskLabel)).toEqual(['first:TASK-1', 'second:TASK-1'])
    expect(retainLiveSelection(selected, world, [], both)).toEqual(selected)
    expect(readView(url, world, both).selection).toEqual(selectTask('first:TASK-1'))
    expect(lookupRecordMap(buildMarkdownRecords(world, both)).has('TASK-1')).toBe(false)

    active.delete('first')
    const remaining = (await source.read()).items
    expect(retainLiveSelection(selected, world, [], remaining)).toEqual(noSelection)
    expect(readView(url, world, remaining).selection).toEqual(noSelection)
    const lookup = lookupRecordMap(buildMarkdownRecords(world, remaining))
    expect(autolinkTextNodes('first:TASK-1', lookup)).toEqual(['first:TASK-1'])
    expect(autolinkTextNodes('second:TASK-1', lookup)).toEqual([
      ['a', expect.objectContaining({ 'data-nav-id': 'second:TASK-1' }), 'second:TASK-1'],
    ])
  })
})

test.concurrent('combined tasks keep their local references and link only to their own project', async () => {
  await withWorkspaceFolder(async root => {
    // A folder named "root" must not take the combined map's own project key.
    const child = path.join(root, 'root')
    await cp(path.join(root, 'first'), child, { recursive: true })
    await cp(path.join(child, 'groma'), path.join(root, 'groma'), { recursive: true })
    await writeSuperConfig(root, ['./root'])
    await writes.add(child, { thing: 'actor', name: 'Buyer', overview: 'Buys goods.' })
    for (const project of [root, child]) {
      await addCodeComponent(project, 'web', 'cart', 'Cart', 'src/cart.ts')
    }
    const world = await loadAnnotatedArchitecture(root)
    const source = await createSupergraphWorkSource(await resolveProjectTree(root), async () => ({
      ...EMPTY_WORK_SOURCE,
      async reconfigure() {},
      async read() {
        return { statuses: ['To Do', 'Done'], defaultStatus: 'To Do', items: [{
          id: 'TASK-1', title: 'Review cart', status: 'To Do', assignees: [], updatedAt: '',
          references: ['app', 'src/cart.ts', 'https://example.test/issue'], modifiedFiles: [],
          acceptanceCriteriaCount: 0, acceptanceCriteriaCompleted: 0,
        }] }
      },
    }))
    const { items } = await source.read()
    expect(items[0]!.id).toBe('root:TASK-1')
    expect(items[1]!.id).not.toBe(items[0]!.id)
    expect(touchedElements({ ...items[1]!, references: ['buyer'] }, world)).toEqual(['buyer'])
    for (const item of items) {
      expect(item.references).toEqual(['app', 'src/cart.ts', 'https://example.test/issue'])
      const prefix = item.projectKey === 'root' ? '' : `${item.projectKey}::`
      expect(touchedElements(item, world)).toEqual([`${prefix}app`, `${prefix}cart`])
      expect(touchedElements({ ...item, references: [], modifiedFiles: ['src/cart.ts'] }, world)).toEqual([`${prefix}cart`])
    }
  })
})

test.concurrent('related tasks follow Git moves in their own project without changing the saved file history', async () => {
  await withWorkspaceFolder(async root => {
    await writeSuperConfig(root, ['./first', './second'])
    function git(project: string, ...args: string[]) {
      const cwd = path.join(root, project)
      execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args], { cwd })
    }
    const original = 'src/old cart.ts'
    for (const project of ['first', 'second']) {
      const folder = path.join(root, project)
      await mkdir(path.join(folder, 'src'), { recursive: true })
      await writeFile(path.join(folder, original), `export const ${project} = true\n`)
      await writeFile(path.join(folder, 'inventory'), 'export const items = true\n')
      await writeFile(path.join(folder, 'src/retired.ts'), 'export const obsolete = true\n')
      await writeFile(path.join(folder, 'src/list.ts'), 'export const archive = true\n')
      // A project may be a folder tracked by its parent or have its own checkout.
      git(project === 'first' ? '.' : project, 'init', '--quiet')
      git(project, 'add', 'src', 'inventory')
      git(project, 'commit', '-qm', 'Original files')
      git(project, 'mv', original, `src/${project}.ts`)
      // A move away from list.ts before inventory arrives there belongs to different work.
      git(project, 'mv', 'src/list.ts', 'src/archive.ts')
      git(project, 'rm', '-q', 'src/retired.ts')
      git(project, 'commit', '-qm', 'Move cart and delete retired code')
      git(project, 'mv', 'inventory', 'src/list.ts')
      await addCodeComponent(folder, 'web', project, project, `src/${project}.ts`)
      await addCodeComponent(folder, 'web', 'items', 'Items', 'src/list.ts')
      await addCodeComponent(folder, 'web', 'other', 'Other', 'other/retired.ts')
    }
    const task = {
      id: 'TASK-1', title: 'Update cart', status: 'Doing', assignees: [], updatedAt: '',
      references: ['inventory'], modifiedFiles: [original, 'src/retired.ts'],
      acceptanceCriteriaCount: 0, acceptanceCriteriaCompleted: 0,
    }
    const source = await createSupergraphWorkSource(await resolveProjectTree(root), folder => workSourceSession(folder, {
      ...EMPTY_WORK_SOURCE,
      async read() { return { statuses: ['To Do', 'Doing', 'Done'], defaultStatus: 'To Do', items: [task] } },
    }))
    const work = await source.read()
    const world = await loadAnnotatedArchitecture(root)
    expect(pinsOf(work.items, world, 'Done').map(pin => pin.elementId)).toEqual(['first::first', 'second::second'])
    for (const item of work.items) {
      expect(item.modifiedFiles).toEqual([original, 'src/retired.ts'])
      expect(item.references).toEqual(['inventory'])
      expect(touchedElements(item, world)).toEqual([`${item.projectKey}::${item.projectKey}`, `${item.projectKey}::items`])
    }
    expect(elementWorkGroups(work, 'first::items', world)[0]?.items.map(item => item.id)).toEqual(['first:TASK-1'])

    const first = path.join(root, 'first')
    let updates = 0
    const watch = source.watch(() => { updates++ })
    try {
      git('first', 'commit', '-qm', 'Commit list')
      // The retired path was reused. The new move cannot connect the old work to this file.
      await writeFile(path.join(first, 'src/retired.ts'), 'export const other = true\n')
      git('first', 'add', 'src/retired.ts')
      git('first', 'commit', '-qm', 'Reuse a deleted path')
      await rm(path.join(first, 'other/retired.ts'))
      git('first', 'mv', 'src/retired.ts', 'other/retired.ts')
      git('first', 'mv', 'src/list.ts', 'src/products.ts')
      await addCodeComponent(first, 'web', 'items', 'Items', 'src/products.ts')
      await source.reconfigure()
      expect(updates).toBe(1)
      const refreshed = await source.read()
      const current = await loadAnnotatedArchitecture(root)
      expect(touchedElements(refreshed.items[0]!, current)).toEqual(['first::first', 'first::items'])
      await source.reconfigure()
      expect(updates).toBe(1)
    } finally {
      await watch.close()
    }
  })
})

test.concurrent('superprojects suppress mounted external capsules and store cross-repo component relationships and multi-repo flows at the superproject root', async () => {
  await withWorkspaceFolder(async folder => {
    const firstRoot = path.join(folder, 'first')
    const secondRoot = path.join(folder, 'second')

    await addCodeComponent(firstRoot, 'web', 'checkout-client', 'Checkout client', 'src/client.ts')
    await addCodeComponent(secondRoot, 'api', 'orders-api', 'Orders API', 'src/orders.ts')

    await writes.add(firstRoot, {
      thing: 'external',
      name: 'Second app',
      project: '../second#app',
      overview: 'Downstream backend service.',
    })
    await writes.add(firstRoot, {
      thing: 'relation',
      name: 'src/client.ts',
      relation: 'second-app',
      description: 'Calls downstream service',
      technology: 'HTTPS',
    })

    // Standalone: `second-app` stays an external system and resolves linkedProject on disk.
    const standalone = await loadAnnotatedArchitecture(firstRoot)
    const external = standalone.elements.find(element => element.id === 'second-app')
    expect(external?.external).toBe(true)
    expect(external?.linkedProject).toEqual({
      path: '../second#app',
      title: 'Second',
      href: 'linked/second-app/',
    })

    // Supergraph: mounted `first::second-app` and its coarse external-system edge step aside instead of targeting `second::app`.
    const domain = path.join(folder, 'commerce')
    await writeSuperConfig(domain, ['../first', '../second'])
    await writeSuperConfig(folder, ['./commerce', './absent'])

    const beforeCrossLinks = await loadAnnotatedArchitecture(folder)
    expect(beforeCrossLinks.elements.some(element => element.id === 'first::second-app')).toBe(false)
    expect(beforeCrossLinks.relationships).toEqual([])

    // Internal C4 Systems are rejected as superproject relationship endpoints.
    await expect(writes.add(folder, {
      thing: 'relation',
      name: 'first::app',
      relation: 'second::app',
      description: 'Invalid system-to-system edge',
      technology: 'HTTPS',
    })).rejects.toThrow('source files, components, actors, or unmounted external systems')

    // Cross-repo code-to-code relationship and multi-repo flow live in `<folder>/groma/`.
    await writes.add(folder, {
      thing: 'relation',
      name: 'first/src/client.ts',
      relation: 'second/src/orders.ts',
      description: 'Submits orders',
      technology: 'HTTPS',
    })
    const flowId = await writes.add(folder, {
      thing: 'flow',
      name: 'Submit cross-repo order',
      overview: 'Checkout client submits an order to Orders API.',
      steps: [
        '| From | To | Action |',
        '| --- | --- | --- |',
        '| [Checkout client](first::checkout-client) | [Orders API](second::orders-api) | POST /orders |',
      ].join('\n'),
    })
    expect(flowId).toBe('submit-cross-repo-order')

    const composed = await loadAnnotatedArchitecture(folder)
    expect(composed.relationships.map(rel => [rel.source, rel.target, rel.description])).toEqual([
      ['first::checkout-client', 'second::orders-api', 'Submits orders'],
    ])
    expect(composed.flows.map(fl => ({
      id: fl.id,
      steps: fl.steps.map(st => [st.source, st.target, st.relationshipId]),
    }))).toEqual([
      {
        id: 'submit-cross-repo-order',
        steps: [['first::checkout-client', 'second::orders-api', 'relationship:0']],
      },
    ])

    const viewer = await startWebViewer(folder, { port: 0, scan: false })
    try {
      await fetch(`${viewer.url}/ready`)
      const editResp = await fetch(`${viewer.url}/edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'first/src/client.ts',
          relation: 'second/src/orders.ts',
          description: 'Submits validated orders',
        }),
      })
      expect(editResp.status).toBe(200)
      expect(await editResp.json()).toEqual({ id: 'first::checkout-client' })

      const rootWorld = await (await fetch(`${viewer.url}/world.json`)).json() as WebPayload
      expect(rootWorld.world.relationships[0]?.description).toBe('Submits validated orders')
      expect(rootWorld.world.flows[0]?.id).toBe('submit-cross-repo-order')

      // Nested superproject `/projects/commerce/` opens its own supergraph map instead of an initialization screen.
      await fetch(`${viewer.url}/projects/commerce/ready`)
      const domainWorld = await (await fetch(`${viewer.url}/projects/commerce/world.json`)).json() as WebPayload
      expect(domainWorld.world.elements.some(element => element.id === 'first::checkout-client')).toBe(true)

      // Leaf project `/projects/first/` opens its standalone map (still keeping `second-app` external) and `/linked/second-app/`.
      await fetch(`${viewer.url}/projects/first/ready`)
      const firstWorld = await (await fetch(`${viewer.url}/projects/first/world.json`)).json() as WebPayload
      expect(firstWorld.world.elements.some(element => element.id === 'second-app' && element.external)).toBe(true)

      await fetch(`${viewer.url}/projects/first/linked/second-app/ready`)
      const linkedWorld = await (await fetch(`${viewer.url}/projects/first/linked/second-app/world.json`)).json() as WebPayload
      expect(linkedWorld.world.elements.find(element => element.id === 'app')?.title).toBe('Second app')

      // Undeclared external IDs and missing folders return 404; bare project addresses redirect with 308.
      expect((await fetch(`${viewer.url}/projects/first/linked/evil/world.json`)).status).toBe(404)
      const bare = await fetch(`${viewer.url}/projects/second?system=app`, { redirect: 'manual' })
      expect([bare.status, bare.headers.get('location')]).toEqual([308, '/projects/second/?system=app'])
      expect((await fetch(`${viewer.url}/projects/absent/`)).status).toBe(404)
    } finally {
      await viewer.close()
    }
  })
})

/** The data source a page builds from the boot payload its server embeds. */
async function pageDataSource(page: Response) {
  let json = ''
  const bootReader = new HTMLRewriter().on('script#world', { text(chunk) { json += chunk.text } })
  await bootReader.transform(page).text()
  return createWebDataSource(JSON.parse(json) as WebBootPayload)
}

test.concurrent('combined superproject maps offer no plugin settings, while a mounted project map keeps them', async () => {
  await withWorkspaceFolder(async folder => {
    await writeSuperConfig(path.join(folder, 'commerce'), ['../first', '../second'])
    await writeSuperConfig(folder, ['./commerce'])
    const viewer = await startWebViewer(folder, { port: 0, scan: false })
    try {
      const offersPluginSettings = async (address: string) => {
        await fetch(`${viewer.url}${address}ready`)
        const data = await pageDataSource(await fetch(`${viewer.url}${address}`))
        return data.readPluginSettings !== undefined
      }
      expect(await offersPluginSettings('/')).toBe(false)
      expect(await offersPluginSettings('/projects/commerce/')).toBe(false)
      expect(await offersPluginSettings('/projects/first/')).toBe(true)
    } finally {
      await viewer.close()
    }
  })
})

test.concurrent('a map embedded in Backlog leaves project switching to Backlog, while the standalone map keeps its switcher', async () => {
  await withWorkspaceFolder(async folder => {
    await writeSuperConfig(folder, ['./first', './second'])
    const viewer = await startWebViewer(folder, { port: 0, scan: false })
    try {
      const headerProjectLinks = async (address: string, search = '') => {
        await fetch(`${viewer.url}${address}ready`)
        const links: string[] = []
        await new HTMLRewriter()
          .on('#header #project-switcher', { element() { links.push('switcher') } })
          .on('#header .header-home', { element() { links.push('back link') } })
          .transform(await fetch(`${viewer.url}${address}${search}`)).text()
        return links
      }
      expect(await headerProjectLinks('/')).toEqual(['switcher'])
      expect(await headerProjectLinks('/projects/first/')).toEqual(['switcher'])
      expect(await headerProjectLinks('/', '?embed=backlog')).toEqual([])
      expect(await headerProjectLinks('/projects/first/', '?embed=backlog')).toEqual([])
    } finally {
      await viewer.close()
    }
  })
})

test.concurrent('the outer map writes a nested superproject\'s flow and row in its own folder and refreshes after its edits', async () => {
  await withWorkspaceFolder(async folder => {
    // commerce has no bundle of its own and stores the only row; it and the outer root both store a flow submit-order.
    const commerce = path.join(folder, 'commerce')
    await addCodeComponent(path.join(folder, 'first'), 'web', 'checkout-client', 'Checkout client', 'src/client.ts')
    await addCodeComponent(path.join(folder, 'second'), 'api', 'orders-api', 'Orders API', 'src/orders.ts')
    await writeSuperConfig(commerce, ['../first', '../second'])
    await writeSuperConfig(folder, ['./commerce'])
    const row = { thing: 'relation', name: 'first/src/client.ts', relation: 'second/src/orders.ts', description: 'Submits orders', technology: 'HTTPS' } as const
    await writes.add(commerce, row)
    const steps = '| From | To | Action |\n| --- | --- | --- |\n| [Client](first::checkout-client) | [Orders](second::orders-api) | POST /orders |'
    for (const owner of [commerce, folder]) await writes.add(owner, { thing: 'flow', name: 'Submit order', overview: 'Sends an order.', steps })
    const commerceFlowFile = path.join(commerce, 'groma/flows/submit-order.md')

    const map = await createWebMapSession(folder, { scan: false, workSource: EMPTY_WORK_SOURCE })
    const post = (input: object) => map.fetch(new Request('http://localhost/edit', { method: 'POST', body: JSON.stringify(input) }))
    const flowTitle = async () => ((await (await map.fetch(new Request('http://localhost/world.json'))).json()) as WebPayload)
      .world.flows.find(flow => flow.id === 'commerce::submit-order')?.title
    try {
      expect(await (await post({ id: 'commerce::submit-order', addTags: 'payments', original: {} })).json()).toEqual({ id: 'commerce::submit-order' })
      expect(await readFile(commerceFlowFile, 'utf8')).toContain('payments')
      expect(await readFile(path.join(folder, 'groma/flows/submit-order.md'), 'utf8')).not.toContain('payments')

      const edited = await post({ id: row.name, relation: row.relation, description: 'Submits paid orders' })
      expect(edited.status, await edited.clone().text()).toBe(200)
      expect(await readFile(path.join(commerce, 'groma/relationships.md'), 'utf8')).toContain('Submits paid orders')
      expect(existsSync(path.join(folder, 'groma/relationships.md'))).toBe(false)

      const events = (await map.fetch(new Request('http://localhost/events'))).body!.getReader()
      try {
        await writeFile(commerceFlowFile, (await readFile(commerceFlowFile, 'utf8')).replace('title: Submit order', 'title: Submit a paid order'))
        while (await flowTitle() !== 'Submit a paid order') await events.read()
      } finally { await events.cancel() }
    } finally {
      await map.close()
    }
  })
})
