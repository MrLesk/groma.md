import { expect, test } from 'bun:test'
import { EMPTY_WORK_SOURCE } from '@groma/work-source'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { architectureElementPath } from '../src/architecture-path.ts'
import { writes } from '../src/authoring.ts'
import { readGromaConfig } from '../src/config.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import { GromaFileSystem } from '../src/groma-filesystem.ts'
import { renderArchitectureDocument, writeDocument } from '../src/markdown-emitter.ts'
import { findGromaRoot, resolveProjectTree, selectMountedProject } from '../src/project-discovery.ts'
import type { WebPayload } from '../src/viewers/web/payload.ts'
import { startWebViewer } from '../src/viewers/web/server.ts'
import { touchedElements } from '../src/work/pins.ts'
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

test.concurrent('combined tasks keep their local references and link only to their own project', async () => {
  await withWorkspaceFolder(async root => {
    const first = path.join(root, 'first')
    await cp(path.join(first, 'groma'), path.join(root, 'groma'), { recursive: true })
    await writeSuperConfig(root, ['./first'])
    await writes.add(first, { thing: 'actor', name: 'Buyer', overview: 'Buys goods.' })
    for (const project of [root, first]) {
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
    expect(items.map(item => item.id)).toEqual(['root:TASK-1', 'first:TASK-1'])
    expect(touchedElements({ ...items[1]!, references: ['buyer'] }, world)).toEqual(['buyer'])
    for (const item of items) {
      expect(item.references).toEqual(['app', 'src/cart.ts', 'https://example.test/issue'])
      const prefix = item.id === 'root:TASK-1' ? '' : 'first::'
      expect(touchedElements(item, world)).toEqual([`${prefix}app`, `${prefix}cart`])
      expect(touchedElements({ ...item, references: [], modifiedFiles: ['src/cart.ts'] }, world)).toEqual([`${prefix}cart`])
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
