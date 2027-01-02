import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { EMPTY_WORK_SOURCE } from '@groma/work-source'
import { createWebMapSession } from '../src/viewers/web/map-session.ts'
import type { WebPayload } from '../src/viewers/web/payload.ts'
import manifest from '../plugins/scanners/typescript/package.json'
import { scanTypeScriptSource } from '../plugins/scanners/typescript/src/scan.ts'
import { buildArchitectureModel } from '../src/architecture-model.ts'
import { loadArchitecture } from '../src/architecture-reader.ts'
import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture, reconcileScanObservations } from '../src/core.ts'
import { initializeGroma } from '../src/initialize.ts'
import { collectRepositoryDriftItems, collectSuperprojectDriftItems } from '../src/lint-drift.ts'
import { resolveProjectTree } from '../src/project-discovery.ts'
import { storedRelationships } from '../src/relationship-markdown.ts'
import { scannerFiles } from '../src/scanner/modules/selection.ts'

const typescriptFiles = (root: string) => scannerFiles(root, manifest.groma.scanner)

async function runGit(root: string, args: readonly string[]): Promise<void> {
  const env = { ...process.env }
  delete env.GIT_DIR
  delete env.GIT_WORK_TREE
  delete env.GIT_INDEX_FILE
  const child = Bun.spawn(['git', '-C', root, ...args], { stdout: 'pipe', stderr: 'pipe', env })
  const [code, stderr] = await Promise.all([child.exited, new Response(child.stderr).text()])
  expect(code, stderr).toBe(0)
}

async function initGitRepo(root: string, title: string, checkout = root): Promise<void> {
  await initializeGroma(root, { projectName: title, directory: 'groma' })
  await writeFile(path.join(root, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true },
    include: ['src'],
  }))
  await mkdir(path.join(root, 'src'), { recursive: true })
  await runGit(checkout, ['init', '--quiet'])
  await runGit(root, ['config', 'user.email', 'test@example.com'])
  await runGit(root, ['config', 'user.name', 'Test'])
}

async function cliReport(root: string, command: 'scan' | 'lint', expectedCode: number) {
  const cli = Bun.spawn([process.execPath, path.resolve(import.meta.dir, '../src/cli.ts'), command], {
    cwd: root, stdout: 'pipe', stderr: 'pipe',
  })
  const [exit, out, error] = await Promise.all([
    cli.exited,
    new Response(cli.stdout).text(),
    new Response(cli.stderr).text(),
  ])
  expect(exit, error).toBe(expectedCode)
  return out
}

async function openSavedMap(root: string, readOnly = false) {
  const session = await createWebMapSession(root, { scan: false, readOnly, workSource: EMPTY_WORK_SOURCE })
  return {
    close: session.close,
    async world() {
      const response = await session.fetch(new Request('http://localhost/world.json'))
      return (await response.json() as WebPayload).world
    },
    post(action: string, input: object) {
      return session.fetch(new Request(`http://localhost/${action}`, { method: 'POST', body: JSON.stringify(input) }))
    },
  }
}

async function scanTs(root: string) {
  const obs = await scanTypeScriptSource(root, await typescriptFiles(root))
  return reconcileScanObservations(root, obs === undefined ? [] : [obs])
}

function ownerOf(world: Awaited<ReturnType<typeof loadAnnotatedArchitecture>>, file: string) {
  return world.elements.find(el => el.code.some(ref => ref.file === file))
}

test.concurrent.each(['.', 'shop'])('scan follows staged and committed Git renames in %s', async directory => {
  const checkout = await mkdtemp(path.join(os.tmpdir(), 'groma-git-rename-'))
  const root = path.join(checkout, directory)
  try {
    await mkdir(root, { recursive: true })
    await initGitRepo(root, 'Shop', checkout)
    await writeFile(path.join(root, 'src/caller.ts'), 'export function submitOrder() { return true }\n')
    await writeFile(path.join(root, 'src/old-order.ts'), 'export function processOrder(id: string) { return id.trim() }\n')
    await writeFile(path.join(root, 'src/store.ts'), 'export function saveOrderRecord(id: string) { return id }\n')
    await runGit(root, ['add', '.'])
    await runGit(root, ['commit', '-m', 'Initial commit'])

    await scanTs(root)
    const initial = await loadAnnotatedArchitecture(root)
    const caller = ownerOf(initial, 'src/caller.ts')!
    const order = ownerOf(initial, 'src/old-order.ts')!
    const store = ownerOf(initial, 'src/store.ts')!

    await writes.edit(root, {
      id: order.id,
      description: 'Validates and coordinates customer orders',
      overview: 'Owns order validation rules.',
      addTags: 'orders',
    })
    await writes.add(root, {
      thing: 'relation',
      name: 'src/caller.ts',
      relation: 'src/old-order.ts',
      description: 'Submits order payload',
      technology: 'HTTPS',
    })
    await writes.add(root, {
      thing: 'relation',
      name: 'src/old-order.ts',
      relation: 'src/store.ts',
      description: 'Persists validated order',
      technology: 'SQL',
    })
    await writes.add(root, {
      thing: 'flow',
      name: 'Place order',
      overview: 'End-to-end order placement.',
      steps: [
        '| From | To | Action |',
        '| --- | --- | --- |',
        `| [${caller.title}](../systems/shop/components/${caller.id}.md) | [${order.title}](../systems/shop/components/${order.id}.md) | Submit |`,
        `| [${order.title}](../systems/shop/components/${order.id}.md) | [${store.title}](../systems/shop/components/${store.id}.md) | Save |`,
      ].join('\n'),
    })
    await runGit(root, ['add', '.'])
    await runGit(root, ['commit', '-m', 'Curate architecture'])

    await runGit(root, ['mv', 'src/old-order.ts', 'src/order-service.ts'])
    const stagedSummary = await scanTs(root)
    expect(stagedSummary.created).toBe(0)

    const afterStaged = await loadAnnotatedArchitecture(root)
    const preservedOrder = afterStaged.elements.find(el => el.id === order.id)!
    expect(preservedOrder.code.map(ref => ref.file)).toEqual(['src/order-service.ts'])
    expect(preservedOrder.overview).toBe('Owns order validation rules.')
    expect(preservedOrder.tags).toEqual(['orders'])
    expect(afterStaged.flows).toHaveLength(1)
    expect(afterStaged.relationships).toEqual(expect.arrayContaining([
      expect.objectContaining({
        source: caller.id,
        target: order.id,
        connections: [expect.objectContaining({ source: 'src/caller.ts', target: 'src/order-service.ts', authored: true })],
      }),
      expect.objectContaining({
        source: order.id,
        target: store.id,
        connections: [expect.objectContaining({ source: 'src/order-service.ts', target: 'src/store.ts', authored: true })],
      }),
    ]))

    await runGit(root, ['add', '.'])
    await runGit(root, ['commit', '-m', 'Commit order-service rename'])
    await runGit(root, ['mv', 'src/store.ts', 'src/order-repository.ts'])
    await runGit(root, ['commit', '-m', 'Rename store to order-repository'])

    const committedSummary = await scanTs(root)
    expect(committedSummary.created).toBe(0)

    const afterCommitted = await loadAnnotatedArchitecture(root)
    const preservedStore = afterCommitted.elements.find(el => el.id === store.id)!
    expect(preservedStore.code.map(ref => ref.file)).toEqual(['src/order-repository.ts'])
    expect(afterCommitted.flows).toHaveLength(1)
    const records = await loadArchitecture(root)
    const model = buildArchitectureModel(records.documents)
    expect(collectRepositoryDriftItems(root, records.documents, model.elements)).toEqual([])
  } finally {
    await rm(checkout, { recursive: true, force: true })
  }
})

test.concurrent('opening a saved map reviews missing files without scanning and refreshes after each approved repair', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-link-review-'))
  try {
    await initGitRepo(root, 'Billing')
    for (const file of ['checkout', 'legacy', 'billing']) {
      await writeFile(path.join(root, `src/${file}.ts`), `export const ${file} = true`)
    }
    await scanTs(root)
    const incoming = { id: 'src/checkout.ts', relation: 'src/legacy.ts' }
    const outgoing = { id: 'src/legacy.ts', relation: 'src/billing.ts' }
    for (const { id, relation } of [incoming, outgoing]) {
      await writes.add(root, { thing: 'relation', name: id, relation, description: 'Charges card', technology: 'HTTPS' })
    }
    await rm(path.join(root, 'src/legacy.ts'))

    const preview = await openSavedMap(root, true)
    try {
      expect((await preview.world()).staleRelationships).toHaveLength(2)
      expect((await preview.post('remove', outgoing)).status).toBe(403)
    } finally {
      await preview.close()
    }

    const map = await openSavedMap(root)
    try {
      expect((await map.world()).staleRelationships).toContainEqual(
        expect.objectContaining({ source: incoming.id, target: incoming.relation, targetIssue: 'missing' }),
      )
      expect((await map.post('edit', { ...incoming, newTarget: 'src/billing.ts' })).ok).toBe(true)
      const repaired = await map.world()
      expect(repaired.relationships).toContainEqual(expect.objectContaining({ description: 'Charges card', technology: 'HTTPS' }))
      expect(repaired.staleRelationships).toEqual([
        expect.objectContaining({ source: outgoing.id, target: outgoing.relation, sourceIssue: 'missing' }),
      ])
      expect((await map.post('remove', outgoing)).ok).toBe(true)
      expect((await map.world()).staleRelationships ?? []).toHaveLength(0)
    } finally {
      await map.close()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('deleted files with authored relationships leave groma.code on scan, surface in lint, and can be repointed or removed', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-deleted-drift-'))
  try {
    await initGitRepo(root, 'Billing')
    await writeFile(path.join(root, 'src/checkout.ts'), 'export function checkout() { return 1 }\n')
    await writeFile(path.join(root, 'src/legacy-billing.ts'), 'export function billLegacy() { return 2 }\n')
    await writeFile(path.join(root, 'src/modern-billing.ts'), 'export function billModern() { return 3 }\n')
    await writeFile(path.join(root, 'src/ledger.ts'), 'export function writeLedger() { return 4 }\n')
    await runGit(root, ['add', '.'])
    await runGit(root, ['commit', '-m', 'Initial billing sources'])

    await scanTs(root)
    const initial = await loadAnnotatedArchitecture(root)
    const checkout = ownerOf(initial, 'src/checkout.ts')!
    const legacy = ownerOf(initial, 'src/legacy-billing.ts')!
    const modern = ownerOf(initial, 'src/modern-billing.ts')!

    await writes.add(root, {
      thing: 'relation',
      name: 'src/checkout.ts',
      relation: 'src/legacy-billing.ts',
      description: 'Charges customer card',
      technology: 'HTTPS',
    })
    await writes.add(root, {
      thing: 'relation',
      name: 'src/legacy-billing.ts',
      relation: 'src/ledger.ts',
      description: 'Appends ledger entry',
      technology: 'SQL',
    })

    // Delete legacy-billing.ts without a rename and scan
    await rm(path.join(root, 'src/legacy-billing.ts'))
    await scanTs(root)

    const afterDelete = await loadAnnotatedArchitecture(root)
    const emptyLegacy = afterDelete.elements.find(el => el.id === legacy.id)!
    expect(emptyLegacy.code).toEqual([])

    // Authored rows stay preserved in Markdown and are reported by lint drift
    const recordsAfterScan = await loadArchitecture(root)
    const modelAfterScan = buildArchitectureModel(recordsAfterScan.documents)
    const storedAfterScan = storedRelationships(recordsAfterScan.documents, modelAfterScan.elements, (_c, f, m) => {
      throw new Error(`${f}: ${m}`)
    })
    expect(storedAfterScan).toHaveLength(2)

    const drift = collectRepositoryDriftItems(root, recordsAfterScan.documents, modelAfterScan.elements)
    expect(drift.some(item => item.includes('src/checkout.ts -> src/legacy-billing.ts') && item.includes('src/legacy-billing.ts'))).toBe(true)
    expect(drift.some(item => item.includes('src/legacy-billing.ts -> src/ledger.ts'))).toBe(true)
    expect(drift.some(item => item.includes(legacy.id))).toBe(true)

    const report = await cliReport(root, 'scan', 0)
    expect(report).toContain('src/checkout.ts -> src/legacy-billing.ts')
    expect(report).toContain('src/legacy-billing.ts -> src/ledger.ts')
    expect(await cliReport(root, 'lint', 1)).toContain('src/legacy-billing.ts')

    // Repoint incoming relationship from deleted legacy-billing.ts to modern-billing.ts
    await writes.edit(root, {
      id: 'src/checkout.ts',
      relation: 'src/legacy-billing.ts',
      newTarget: 'src/modern-billing.ts',
    })
    const afterRepoint = await loadAnnotatedArchitecture(root)
    expect(afterRepoint.relationships).toEqual([
      expect.objectContaining({
        source: checkout.id,
        target: modern.id,
        description: 'Charges customer card',
        technology: 'HTTPS',
      }),
    ])

    // Removing the empty legacy component explains the stale row instead of asking for groma scan
    await expect(writes.remove(root, { id: legacy.id })).rejects.toThrow('src/legacy-billing.ts -> src/ledger.ts')

    // Remove the stale outgoing relationship and then remove the empty component cleanly
    await writes.remove(root, { id: 'src/legacy-billing.ts', relation: 'src/ledger.ts' })
    await writes.remove(root, { id: legacy.id })

    const cleanedRecords = await loadArchitecture(root)
    const cleanedModel = buildArchitectureModel(cleanedRecords.documents)
    expect(cleanedModel.elements.some(el => el.id === legacy.id)).toBe(false)
    expect(collectRepositoryDriftItems(root, cleanedRecords.documents, cleanedModel.elements)).toEqual([])

    // Flow-backed component with a redundant deleted file drops the deleted file on scan, and pre-scan missing files can be removed directly
    await writeFile(path.join(root, 'src/redundant-billing.ts'), 'export function billRedundant() { return 5 }\n')
    await writeFile(path.join(root, 'src/temp-hook.ts'), 'export function runHook() { return 6 }\n')
    await scanTs(root)
    const withExtras = await loadAnnotatedArchitecture(root)
    const redundantOwner = ownerOf(withExtras, 'src/redundant-billing.ts')!
    await writes.edit(root, { id: modern.id, combine: [redundantOwner.id] })
    await writes.add(root, {
      thing: 'relation',
      name: 'src/checkout.ts',
      relation: 'src/redundant-billing.ts',
      description: 'Fallback billing call',
      technology: 'HTTPS',
    })
    await writes.add(root, {
      thing: 'relation',
      name: 'src/checkout.ts',
      relation: 'src/temp-hook.ts',
      description: 'Notifies temporary hook',
      technology: 'HTTPS',
    })
    await writes.add(root, {
      thing: 'flow',
      name: 'Charge card',
      overview: 'Checkout charges card through Modern Billing.',
      steps: [
        '| From | To | Action |',
        '| --- | --- | --- |',
        `| [${checkout.title}](../systems/billing/components/${checkout.id}.md) | [${modern.title}](../systems/billing/components/${modern.id}.md) | Charge |`,
      ].join('\n'),
    })

    // Delete temp-hook.ts WITHOUT scanning: removeRelation succeeds immediately while still listed in groma.code
    await rm(path.join(root, 'src/temp-hook.ts'))
    await writes.remove(root, { id: 'src/checkout.ts', relation: 'src/temp-hook.ts' })

    // Delete redundant-billing.ts WITH an active flow on checkout -> modern: scan drops redundant-billing.ts because modern-billing.ts keeps the flow alive
    await rm(path.join(root, 'src/redundant-billing.ts'))
    await scanTs(root)
    const afterRedundantScan = await loadAnnotatedArchitecture(root)
    expect(afterRedundantScan.elements.find(el => el.id === modern.id)!.code.map(ref => ref.file)).toEqual(['src/modern-billing.ts'])
    expect(afterRedundantScan.flows).toHaveLength(1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('superprojects report, repoint, and remove stale cross-repository relationships', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-super-drift-'))
  try {
    const firstRoot = path.join(root, 'first')
    const secondRoot = path.join(root, 'packages/second')
    await initGitRepo(firstRoot, 'First')
    await initGitRepo(secondRoot, 'Second')
    await writeFile(path.join(firstRoot, 'src/client.ts'), 'export function callApi() { return 1 }\n')
    await writeFile(path.join(secondRoot, 'src/old-api.ts'), [
      "import { track } from './events.ts'; import { serveNew } from './new-api.ts'",
      'export function serveOld() { return serveNew({ track: track }) }',
    ].join('\n'))
    await writeFile(path.join(secondRoot, 'src/new-api.ts'),
      'export function serveNew(options: { track(): boolean }) { return options.track() }')
    await writeFile(path.join(secondRoot, 'src/dead-api.ts'), 'export function serveDead() { return 4 }\n')
    await writeFile(path.join(secondRoot, 'src/events.ts'), 'export function track() { return true }')
    await scanTs(firstRoot)
    await scanTs(secondRoot)
    await writes.add(secondRoot, {
      thing: 'relation', name: 'src/events.ts', relation: 'src/dead-api.ts',
      description: 'Sends local events', technology: 'HTTPS',
    })

    await initializeGroma(root, { projectName: 'Platform', directory: 'groma' })
    await writeFile(path.join(root, 'groma/config.json'), JSON.stringify({
      scanners: [],
      projects: ['./first', './packages/second'],
    }, null, 2))

    await writes.add(root, {
      thing: 'relation', name: 'first/src/client.ts',
      relation: 'second/src/old-api.ts',
      description: 'Fetches profile',
      technology: 'HTTPS',
    })
    await writes.add(root, {
      thing: 'relation', name: 'first/src/client.ts',
      relation: 'second/src/dead-api.ts',
      description: 'Fetches legacy metrics', technology: 'HTTPS',
    })
    await writes.add(root, {
      thing: 'flow', name: 'Load profile',
      overview: 'Client loads profile from Second.',
      steps: [
        '| From | To | Action |',
        '| --- | --- | --- |',
        '| [Client](first::client) | [Old Api](second::old-api) | Fetch |',
      ].join('\n'),
    })

    await writes.add(root, {
      thing: 'flow', name: 'Send events', overview: 'Second reports metrics.',
      steps: '| From | To | Action |\n| --- | --- | --- |\n| [Events](second::events) | [Dead](second::dead-api) | Send |',
    })
    await rm(path.join(secondRoot, 'src/dead-api.ts'))
    const saved = await openSavedMap(root)
    try {
      const pair = { storedIn: { project: 'second' }, id: 'second/src/events.ts', relation: 'second/src/dead-api.ts' }
      expect(await (await saved.post('remove', pair)).text()).toContain('send-events')
      expect(await (await saved.post('edit', { ...pair, newTarget: 'second/src/new-api.ts' })).text()).toContain('send-events')
    } finally {
      await saved.close()
    }
    // A local and a shared row can supply the same step. Removing just one preserves it.
    const shared = {
      thing: 'relation' as const, name: 'second/src/events.ts', relation: 'second/src/dead-api.ts',
      description: 'Sends shared events', technology: 'HTTPS',
    }
    await writes.add(root, shared)
    await writes.remove(root, { id: shared.name, relation: shared.relation })
    expect((await loadAnnotatedArchitecture(root)).flows.map(flow => flow.id)).toContain('send-events')
    await writes.remove(root, { id: 'send-events' })
    await writes.add(root, shared)

    // Dropping a derived connection in the child must not prevent a repair in the combined map.
    await writes.add(secondRoot, {
      thing: 'flow', name: 'Report traffic', overview: 'The service reports a call.',
      steps: `| From | To | Action |
| --- | --- | --- |
| [New](../systems/second/components/new-api.md) | [Events](../systems/second/components/events.md) | Send |`,
    })
    await rm(path.join(secondRoot, 'src/old-api.ts'))
    await scanTs(secondRoot)

    const tree = await resolveProjectTree(root)
    const drift = await collectSuperprojectDriftItems(tree)
    expect(drift.some(item => item.includes('first/src/client.ts -> second/src/old-api.ts'))).toBe(true)
    expect(drift.some(item => item.includes('first/src/client.ts -> second/src/dead-api.ts'))).toBe(true)

    const map = await openSavedMap(root)
    try {
      const world = await map.world()
      expect(world.staleRelationships).toContainEqual(
        expect.objectContaining({ source: 'first/src/client.ts', target: 'second/src/dead-api.ts', targetIssue: 'missing' }),
      )
      expect(world.unresolvedFlowSteps?.map(step => step.flow).sort()).toEqual(['load-profile', 'second::report-traffic'])
      const local = world.staleRelationships!.find(row => row.storedIn && 'project' in row.storedIn && row.storedIn.project === 'second')!
      expect(local.source).toBe('second/src/events.ts')
      expect((await map.post('edit', {
        storedIn: local.storedIn, id: local.source, relation: local.target, newTarget: 'second/src/new-api.ts',
      })).ok).toBe(true)
      expect((await map.world()).staleRelationships?.map(row => row.description)).toContain('Sends shared events')
      expect((await map.post('remove', {
        storedIn: { superproject: 'root' }, id: 'second/src/events.ts', relation: 'second/src/dead-api.ts',
      })).ok).toBe(true)
      expect((await map.world()).staleRelationships).toHaveLength(2)
    } finally {
      await map.close()
    }

    await writes.remove(secondRoot, { id: 'report-traffic' })
    // Repoint old-api.ts -> new-api.ts and update flow step, and remove dead-api.ts relation
    await writes.edit(root, {
      id: 'first/src/client.ts',
      relation: 'second/src/old-api.ts',
      newTarget: 'second/src/new-api.ts',
    })
    await writes.remove(root, {
      id: 'first/src/client.ts',
      relation: 'second/src/dead-api.ts',
    })
    await writes.edit(root, {
      id: 'load-profile',
      steps: [
        '| From | To | Action |',
        '| --- | --- | --- |',
        '| [Client](first::client) | [New Api](second::new-api) | Fetch |',
      ].join('\n'),
    })

    expect(await collectSuperprojectDriftItems(await resolveProjectTree(root))).toEqual([])
    const supergraph = await loadAnnotatedArchitecture(root)
    expect(supergraph.relationships).toHaveLength(2)
    expect(supergraph.relationships).toContainEqual(expect.objectContaining({
      source: 'second::events', target: 'second::new-api', description: 'Sends local events',
    }))
    expect(supergraph.relationships).toContainEqual(
      expect.objectContaining({
        source: 'first::client',
        target: 'second::new-api',
        description: 'Fetches profile',
      }),
    )
    expect(supergraph.flows).toHaveLength(1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
