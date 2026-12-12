import { expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { addScanner } from '../src/scanner/modules/inventory.ts'
import manifest from '../plugins/scanners/typescript/package.json'
import { scanTypeScriptSource } from '../plugins/scanners/typescript/src/scan.ts'
import { loadArchitecture } from '../src/architecture-reader.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import { editArchitecture } from '../src/edit.ts'
import { addFlow } from '../src/flow-authoring.ts'
import { renderPlainRecord } from '../src/plain-world.ts'
import { addRelation, acceptRelation, editRelation, removeRelation } from '../src/relation.ts'
import { inferRelationships } from '../src/relationship-inference.ts'
import { scanRepository } from '../src/scanner.ts'
import type { AnnotatedArchitectureModel } from '../src/types.ts'
import { scannerFiles } from '../src/scanner/modules/selection.ts'

/** The files Groma hands the TypeScript scanner with its package defaults. */
const typescriptFiles = (root: string) => scannerFiles(root, manifest.groma.scanner)

async function repository(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-operation-relations-'))
  await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
  await mkdir(path.join(root, 'src'))
  await cp(path.resolve(import.meta.dir, '../test/fixtures/operation-wiring'), path.join(root, 'src'), { recursive: true })
  await writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'fixture', bin: 'src/caller.ts' }))
  const git = Bun.spawn(['git', 'init', '--quiet'], { cwd: root, stdout: 'ignore', stderr: 'pipe' })
  expect(await git.exited, await new Response(git.stderr).text()).toBe(0)
  await addScanner(root, path.resolve(import.meta.dir, '../plugins/scanners/typescript'))
  return root
}

function owner(model: AnnotatedArchitectureModel, file: string) {
  const element = model.elements.find(item => item.code.some(reference => reference.file === `src/${file}.ts`))
  if (element === undefined) throw new Error(`missing owner for ${file}`)
  return element
}

const ends = { source: 'src/worker.ts', target: 'src/provider.ts' }

test.concurrent('named callbacks aggregate once per directed pair across invocation and scanner order', async () => {
  const root = await repository()
  try {
    await writeFile(path.join(root, 'src/caller.ts'), `
import { send } from './api.ts'
import { run } from './worker.ts'
run({ cancelled: send, error: send, merged: send })
`)
    await writeFile(path.join(root, 'src/worker.ts'), `
export function run(actions) {
  actions.merged('result'); actions.cancelled('result');
  actions.error('result'); actions.merged('again');
}
`)
    const observation = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    const reversed = { ...observation, invocations: [...observation.invocations!].reverse() }
    const owners = new Map(observation.files.map(file => [file.file, file.file]))
    const rows = inferRelationships([observation, reversed], owners)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject(ends)
    expect(rows[0]!.description.split(': ')[1]?.split(', ')).toEqual(['cancelled', 'error', 'merged'])
    expect(rows[0]!.description.match(/callbacks/g)).toHaveLength(1)
    expect(inferRelationships([reversed, observation], owners)).toEqual(rows)
    await scanRepository(root)
    const first = await loadAnnotatedArchitecture(root)
    expect(first.relationships[0]!.connections?.[0]?.description).toBe(rows[0]!.description)
    await scanRepository(root)
    expect(await loadAnnotatedArchitecture(root)).toEqual(first)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('operation resolution follows aliases but preserves executable wrappers and concrete callback bindings', async () => {
  const root = await repository()
  try {
    const observation = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    const operations = new Map(observation.operations!.map(operation => [operation.id, operation]))
    const resolved = observation.invocations!.map(invocation => ({
      ...invocation,
      source: operations.get(invocation.source)!.file,
      targets: invocation.targets.map(id => operations.get(id)!.file),
    }))
    expect(resolved).toContainEqual(expect.objectContaining({ source: 'src/caller.ts', targets: ['src/provider.ts'], unresolved: false }))
    expect(resolved).toContainEqual(expect.objectContaining({ source: 'src/wrapper.ts', targets: ['src/provider.ts'], unresolved: false }))
    expect(resolved).toContainEqual(expect.objectContaining({
      source: 'src/worker.ts', targets: ['src/provider.ts'], unresolved: false,
      member: 'deliver', binding: {
        file: 'src/caller.ts', line: 6,
        position: (await readFile(path.join(root, 'src/caller.ts'), 'utf8')).indexOf('run('),
      },
    }))
    expect(resolved.some(call => call.targets.includes('src/api.ts'))).toBeFalse()
    const owners = new Map(observation.files.map(file => [file.file, file.file]))
    expect(inferRelationships([observation], owners).map(row => [row.source, row.target])).toEqual([[ends.source, ends.target]])
    owners.set(ends.target, owners.get(ends.source)!)
    expect(inferRelationships([observation], owners)).toEqual([])
    await writeFile(path.join(root, 'src/api.ts'), "export { wrap as send } from './wrapper.ts'\n")
    const wrapped = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    const wrappedFiles = new Map(wrapped.operations!.map(operation => [operation.id, operation.file]))
    const callerTargets = wrapped.invocations!.filter(invocation => wrappedFiles.get(invocation.source) === 'src/caller.ts')
      .flatMap(invocation => invocation.targets.map(id => wrappedFiles.get(id)))
    expect(callerTargets).toContain('src/wrapper.ts')
    expect(callerTargets).not.toContain('src/provider.ts')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a call to an overloaded function reaches its implementation and binds the callbacks it supplies', async () => {
  const root = await repository()
  try {
    await writeFile(path.join(root, 'src/worker.ts'), `
export function run(actions: { deliver(value: string): string }): string
export function run(actions: { deliver(value: string): string }, label: string): string
export function run(actions: { deliver(value: string): string }): string {
  return actions.deliver('result')
}
`)
    const observation = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    const operations = new Map(observation.operations!.map(operation => [operation.id, operation.file]))
    const callback = observation.invocations!.find(invocation => invocation.member === 'deliver')!
    expect(callback.targets.map(id => operations.get(id))).toEqual(['src/provider.ts'])
    expect(callback.binding?.file).toBe('src/caller.ts')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('uncertain alternatives prevent emission even when one known callback target remains', async () => {
  const root = await repository()
  try {
    await writeFile(path.join(root, 'src/caller.ts'), `
import { send } from './api.ts'
import { run } from './worker.ts'
declare const unknown: (value: string) => string
declare const choose: boolean
run({ deliver: choose ? send : unknown })
`)
    const observation = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    const callback = observation.invocations!.find(invocation => invocation.member === 'deliver')!
    expect(callback.targets).toHaveLength(1)
    expect(callback.unresolved).toBeTrue()
    expect(inferRelationships([observation], new Map(observation.files.map(file => [file.file, file.file])))).toEqual([])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('repeated forwarding preserves distinct concrete bindings without multiplying identical evidence', async () => {
  const root = await repository()
  try {
    const forwarding = Array.from({ length: 6 }, (_, index) => {
      const target = index === 0 ? 'run' : `forward${index - 1}`
      return `function forward${index}(actions) { ${`${target}(actions);`.repeat(4)} }`
    }).join('\n')
    await writeFile(path.join(root, 'src/caller.ts'), `
import { send } from './api.ts'
import { wrap } from './wrapper.ts'
import { run } from './worker.ts'
declare const unknown: (value: string) => string
${forwarding}
forward5({ deliver: send })
forward5({ deliver: wrap })
forward5({ deliver: unknown })
`)
    const observation = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    const operations = new Map(observation.operations!.map(operation => [operation.id, operation.file]))
    const callbacks = observation.invocations!.filter(invocation => invocation.member === 'deliver')
    expect(callbacks).toHaveLength(3)
    expect(callbacks.map(callback => callback.targets.map(id => operations.get(id)))).toEqual([
      ['src/provider.ts'], ['src/wrapper.ts'], [],
    ])
    expect(callbacks.map(callback => callback.unresolved)).toEqual([false, false, true])
    expect(inferRelationships([observation], new Map(observation.files.map(file => [file.file, file.file])))
      .map(row => row.target)).toEqual(['src/provider.ts', 'src/wrapper.ts'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('scan stores selected interactions without analysis graphs and reload projects current owners', async () => {
  const root = await repository()
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/curation/groma/systems/shop'), path.join(root, 'groma/systems/shop'), { recursive: true })
    await scanRepository(root)
    const raw = await loadAnnotatedArchitecture(root)
    const source = owner(raw, 'worker'), target = owner(raw, 'provider')
    expect(raw.relationships.map(row => [row.source, row.target])).toEqual([[source.id, target.id]])
    expect(raw.relationships[0]!.connections).toEqual([expect.objectContaining({ ...ends, authored: false })])
    expect((await loadAnnotatedArchitecture(root)).relationships).toEqual(raw.relationships)
    await editArchitecture(root, { id: source.id, parent: 'shop-shop' })
    await editArchitecture(root, { id: target.id, parent: 'shop-shop' })
    await editArchitecture(root, { id: source.id, combine: [target.id] })
    expect((await loadAnnotatedArchitecture(root)).relationships).toEqual([])
    await scanRepository(root)
    expect((await loadAnnotatedArchitecture(root)).relationships).toEqual([])
  } finally { await rm(root, { recursive: true, force: true }) }
})

for (const destination of ['stored', 'literal'] as const) {
  test.concurrent(`moving an owner preserves a relationship to a ${destination} route-group path`, async () => {
    const root = await repository()
    try {
      await mkdir(path.join(root, 'src/(tabs)'))
      await rename(path.join(root, 'src/provider.ts'), path.join(root, 'src/(tabs)/index.tsx'))
      await writeFile(path.join(root, 'src/api.ts'), "export { deliver as send } from './(tabs)/index.tsx'\n")
      await writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'fixture' }))
      await cp(path.resolve(import.meta.dir, '../test/fixtures/curation/groma/systems/shop'), path.join(root, 'groma/systems/shop'), { recursive: true })
      await scanRepository(root)
      const before = await loadAnnotatedArchitecture(root)
      const source = owner(before, 'worker')
      const connections = before.relationships.flatMap(row => row.connections ?? [])
      expect(connections).toEqual([expect.objectContaining({ source: ends.source, target: 'src/(tabs)/index.tsx' })])
      if (destination === 'literal') {
        const records = await loadArchitecture(root)
        const document = records.documents.find(item => (item.frontmatter.groma as { id: string }).id === source.id)!
        const filename = path.join(root, document.sourceFilename)
        const stored = await readFile(filename, 'utf8')
        await writeFile(filename, stored.replaceAll('%28', '(').replaceAll('%29', ')'))
      }

      await editArchitecture(root, { id: source.id, parent: 'shop-shop' })

      const after = await loadAnnotatedArchitecture(root)
      expect(owner(after, 'worker').parent).toBe('shop-shop')
      expect(after.relationships.flatMap(row => row.connections ?? [])).toEqual(connections)
    } finally { await rm(root, { recursive: true, force: true }) }
  })
}

test.concurrent('editing a derived interaction takes authorship and preserves its meaning through rescans', async () => {
  const root = await repository()
  try {
    await scanRepository(root)
    const source = owner(await loadAnnotatedArchitecture(root), 'worker')
    const example = '```markdown\n## Relationships\nA relationship example.\n```'
    await editArchitecture(root, { id: source.id, overview: `Explains the interaction.\n\n${example}` })
    await editRelation(root, { ...ends, description: 'Sends the completed result', technology: 'Callback' })
    const records = await loadArchitecture(root)
    const document = records.documents.find(item => (item.frontmatter.groma as { id: string }).id === source.id)!
    expect(document.body).toContain(example)
    await scanRepository(root)
    const after = await loadAnnotatedArchitecture(root)
    expect(after.relationships).toHaveLength(1)
    expect(after.relationships[0]!.connections).toEqual([expect.objectContaining({ ...ends, authored: true })])
    await writeFile(path.join(root, 'src/worker.ts'), 'export function run(): void {}\n')
    await scanRepository(root)
    expect((await loadAnnotatedArchitecture(root)).relationships).toEqual(after.relationships)
    await expect(addRelation(root, { ...ends, description: 'Another', technology: 'Callback' })).rejects.toThrow()
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('authored relationship text retains literal pipes', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-relationship-text-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/edit'), root, { recursive: true })
    const input = {
      source: 'src/stock.ts',
      target: 'src/orders.ts',
      description: 'Reports current | projected stock levels',
      technology: 'Callback | event',
    }
    await addRelation(root, input)
    const { relationships } = await loadAnnotatedArchitecture(root)
    expect(relationships.flatMap(row => row.connections ?? [])).toContainEqual(
      expect.objectContaining({ ...input, authored: true }),
    )
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('draft interactions stay separate from current derivation and require explicit acceptance', async () => {
  const root = await repository()
  try {
    await scanRepository(root)
    await addRelation(root, { ...ends, description: 'Publishes the result', technology: 'Callback' }, 'draft')
    await scanRepository(root)
    const before = (await loadAnnotatedArchitecture(root)).relationships[0]!
    expect(new Set(before.connections?.map(row => `${row.authored}:${row.status}`))).toEqual(new Set(['false:stable', 'true:draft']))
    await acceptRelation(root, ends)
    const after = (await loadAnnotatedArchitecture(root)).relationships[0]!
    expect(after.connections).toEqual([expect.objectContaining({ ...ends, authored: true, status: 'stable' })])
    await expect(removeRelation(root, ends)).rejects.toThrow()
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('removing the observed callback removes only the derived interaction', async () => {
  const root = await repository()
  try {
    await scanRepository(root)
    await writeFile(path.join(root, 'src/worker.ts'), 'export function run(): void {}\n')
    await scanRepository(root)
    expect((await loadAnnotatedArchitecture(root)).relationships).toEqual([])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('a supplied member overwritten by the receiver does not retain its original provider claim', async () => {
  const root = await repository()
  try {
    await writeFile(path.join(root, 'src/worker.ts'), `
export function run(actions: { deliver(value: string): string }): string {
  actions.deliver = value => value
  return actions.deliver('result')
}
`)
    const observation = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    expect(observation.invocations!.find(invocation => invocation.member === 'deliver')?.unresolved).toBeTrue()
    expect(inferRelationships([observation], new Map(observation.files.map(file => [file.file, file.file])))).toEqual([])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('changing a supplied object before passing it leaves the provider unresolved', async () => {
  const root = await repository()
  try {
    await writeFile(path.join(root, 'src/caller.ts'), `
import { send } from './api.ts'
import { run } from './worker.ts'
const actions = { deliver: send }
actions.deliver = value => value
run(actions)
`)
    const observation = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    expect(observation.invocations!.find(invocation => invocation.member === 'deliver')?.unresolved).toBeTrue()
    expect(inferRelationships([observation], new Map(observation.files.map(file => [file.file, file.file])))).toEqual([])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('all known alternatives within one binding must have the same provider owner', async () => {
  const root = await repository()
  try {
    await writeFile(path.join(root, 'src/caller.ts'), `
import { send } from './api.ts'
import { wrap } from './wrapper.ts'
import { run } from './worker.ts'
declare const choose: boolean
run({ deliver: choose ? send : wrap })
`)
    const observation = (await scanTypeScriptSource(root, await typescriptFiles(root)))!
    const callback = observation.invocations!.find(invocation => invocation.member === 'deliver')!
    expect(callback.targets).toHaveLength(2)
    expect(callback.unresolved).toBeFalse()
    const owners = new Map(observation.files.map(file => [file.file, file.file]))
    expect(inferRelationships([observation], owners)).toEqual([])
    owners.set('src/wrapper.ts', 'src/provider.ts')
    expect(inferRelationships([observation], owners).map(row => row.target)).toEqual(['src/provider.ts', 'src/wrapper.ts'])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('authored relationships survive angle-bracket generics, :: lines, ### subheadings, and CRLF across scan, view, and flows', async () => {
  const root = await repository()
  try {
    await scanRepository(root)
    const initial = await loadAnnotatedArchitecture(root)
    const caller = owner(initial, 'caller')
    const wrapper = owner(initial, 'wrapper')
    await editArchitecture(root, {
      id: caller.id,
      overview: [
        'Dispatches async Task<CommandResult> and ICoreHandle<Request> calls into <AcadProcess>.',
        '::global::System.Bridge',
        '',
        '### Relationships',
        '',
        'Talks to the core handler over an in-process handle.',
      ].join('\n'),
    })
    const records = await loadArchitecture(root)
    const callerDoc = records.documents.find(doc => (doc.frontmatter.groma as { id: string }).id === caller.id)!
    const wrapperDoc = records.documents.find(doc => (doc.frontmatter.groma as { id: string }).id === wrapper.id)!
    const callerDiskPath = path.join(root, callerDoc.sourceFilename)
    await writeFile(callerDiskPath, (await readFile(callerDiskPath, 'utf8')).replaceAll('\n', '\r\n'))

    await addRelation(root, {
      source: 'src/caller.ts',
      target: 'src/wrapper.ts',
      description: 'Forwards Task<Result> requests',
      technology: 'ICoreHandle<Req>',
    })
    expect(await readFile(callerDiskPath, 'utf8')).not.toContain('\r\n')

    await scanRepository(root)
    const world = await loadAnnotatedArchitecture(root)
    const rel = world.relationships.find(item => item.source === caller.id && item.target === wrapper.id)
    expect(rel).toBeDefined()
    expect(rel!.description).toBe('Forwards Task<Result> requests')
    expect(rel!.technology).toBe('ICoreHandle<Req>')

    const plainView = await renderPlainRecord(root, caller.id, true, {
      skip: 0, maxCount: 50, count: false, command: ['groma', 'view', caller.id],
    })
    expect(plainView.ok).toBeTrue()
    if (plainView.ok) expect(plainView.text).toContain(`${caller.id} -> ${wrapper.id}`)

    const stepFrom = `../${callerDoc.sourceFilename.slice('groma/'.length)}`
    const stepTo = `../${wrapperDoc.sourceFilename.slice('groma/'.length)}`
    const flowId = await addFlow(root, 'Dispatch command', {
      overview: 'Dispatches Task<Result> through wrapper.',
      steps: `| From | To | Action |\n| --- | --- | --- |\n| [Caller](${stepFrom}) | [Wrapper](${stepTo}) | Forward Task<Result> |`,
    })
    const withFlow = await loadAnnotatedArchitecture(root)
    expect(withFlow.flows.find(flow => flow.id === flowId)?.steps).toEqual([
      expect.objectContaining({ source: caller.id, target: wrapper.id, action: 'Forward Task<Result>' }),
    ])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('Windows backslash file inputs normalize to POSIX paths and out-of-repository relative links fail validation', async () => {
  const root = await repository()
  try {
    await scanRepository(root)
    const initial = await loadAnnotatedArchitecture(root)
    const caller = owner(initial, 'caller')
    const wrapper = owner(initial, 'wrapper')

    await addRelation(root, {
      source: '.\\src\\caller.ts',
      target: 'src\\wrapper.ts',
      description: 'Forwards requests',
      technology: 'IPC',
    })
    const afterAdd = await loadAnnotatedArchitecture(root)
    const rel = afterAdd.relationships.find(item => item.source === caller.id && item.target === wrapper.id)!
    expect(rel.connections).toEqual([
      expect.objectContaining({ source: 'src/caller.ts', target: 'src/wrapper.ts', authored: true }),
    ])

    const fileLookup = await renderPlainRecord(root, '.\\src\\caller.ts', true, {
      skip: 0, maxCount: 50, count: false, command: ['groma', 'view', '.\\src\\caller.ts'],
    })
    expect(fileLookup.ok).toBeTrue()
    if (fileLookup.ok) {
      expect(fileLookup.text).toContain(caller.id)
      expect(fileLookup.text).toContain('src/caller.ts -> src/wrapper.ts')
    }

    const records = await loadArchitecture(root)
    const callerDoc = records.documents.find(doc => (doc.frontmatter.groma as { id: string }).id === caller.id)!
    const callerDiskPath = path.join(root, callerDoc.sourceFilename)
    const cleanSource = await readFile(callerDiskPath, 'utf8')

    // Hand-authored link with Windows backslashes in the repository path still projects to the owning components
    const backslashHrefSource = cleanSource.replace('src/wrapper.ts)', 'src\\wrapper.ts)')
    await writeFile(callerDiskPath, backslashHrefSource)
    const fromBackslashHref = await loadAnnotatedArchitecture(root)
    expect(fromBackslashHref.relationships.some(item => item.source === caller.id && item.target === wrapper.id)).toBeTrue()

    // Hand-authored link with an extra ../ escaping above the repository root is rejected loudly
    const escapedRepoSource = cleanSource.replace('(../', '(../../')
    await writeFile(callerDiskPath, escapedRepoSource)
    await expect(loadAnnotatedArchitecture(root)).rejects.toThrow(/outside the repository/)
  } finally { await rm(root, { recursive: true, force: true }) }
})
