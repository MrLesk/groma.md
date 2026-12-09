import { existsSync } from 'node:fs'
import path from 'node:path'
import type { ScanObservation } from '@groma/scanner'

import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { resolveFlows } from './flow-model.ts'
import { upsertCode } from './markdown-emitter.ts'
import { storedConnections, storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { placeRelationships, saveRelationships } from './relationship-storage.ts'
import { sourceIndex } from './source-index.ts'
import type {
  ArchitectureDocument,
  ArchitectureElement,
  ArchitectureModel,
  ArchitectureRecords,
  CodeReference,
  RelationshipConnection,
} from './types.ts'

function isolatedGitEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  delete env.GIT_DIR
  delete env.GIT_WORK_TREE
  delete env.GIT_INDEX_FILE
  return env
}

async function runGit(repositoryRoot: string, args: readonly string[]): Promise<string | undefined> {
  const child = Bun.spawn(['git', '-C', repositoryRoot, ...args], {
    stdout: 'pipe',
    stderr: 'pipe',
    env: isolatedGitEnv(),
  })
  const [code, stdout] = await Promise.all([child.exited, new Response(child.stdout).text()])
  return code === 0 ? stdout : undefined
}

function parseRenamePairs(stdout: string): Array<{ from: string; to: string }> {
  const tokens = stdout.split('\0')
  const pairs: Array<{ from: string; to: string }> = []
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index] ?? ''
    if (!/^R\d+$/.test(token)) continue
    const from = tokens[index + 1]
    const to = tokens[index + 2]
    if (from && to) pairs.push({ from, to })
    index += 2
  }
  return pairs
}

async function baseCommitsForMissingFiles(
  repositoryRoot: string,
  missingFiles: readonly string[],
): Promise<string[]> {
  const bases = new Set<string>()
  const head = (await runGit(repositoryRoot, ['rev-parse', '--verify', 'HEAD']))?.trim()
  if (!head) return []
  bases.add(head)
  for (const file of missingFiles) {
    const parents = (await runGit(repositoryRoot, ['log', '--diff-filter=D', '-n', '1', '--format=%P', '--', file]))?.trim()
    const firstParent = parents?.split(/\s+/)[0]
    if (firstParent) bases.add(firstParent)
  }
  return [...bases]
}

function selectUnambiguousRenames(
  pairs: readonly { from: string; to: string }[],
  missingFiles: ReadonlySet<string>,
  eligibleTargets: ReadonlySet<string>,
): Map<string, string> {
  const targetsBySource = new Map<string, Set<string>>()
  const sourcesByTarget = new Map<string, Set<string>>()
  for (const { from, to } of pairs) {
    if (!missingFiles.has(from) || !eligibleTargets.has(to)) continue
    const targets = targetsBySource.get(from) ?? new Set<string>()
    targets.add(to)
    targetsBySource.set(from, targets)
    const sources = sourcesByTarget.get(to) ?? new Set<string>()
    sources.add(from)
    sourcesByTarget.set(to, sources)
  }
  const resolved = new Map<string, string>()
  for (const [from, targets] of targetsBySource) {
    if (targets.size !== 1) continue
    const [to] = targets
    if (to !== undefined && sourcesByTarget.get(to)?.size === 1) {
      resolved.set(from, to)
    }
  }
  return resolved
}

/**
 * Resolves unambiguous 1-to-1 Git renames (`oldFile -> newFile`) from missing architecture paths
 * to currently unowned scanned files across staged index moves and committed Git history.
 */
export async function detectGitFileRenames(
  repositoryRoot: string,
  missingFiles: ReadonlySet<string>,
  eligibleTargets: ReadonlySet<string>,
): Promise<Map<string, string>> {
  if (missingFiles.size === 0 || eligibleTargets.size === 0) return new Map()
  if (!existsSync(path.join(repositoryRoot, '.git'))) return new Map()
  const bases = await baseCommitsForMissingFiles(repositoryRoot, [...missingFiles])
  const pairs: Array<{ from: string; to: string }> = []
  for (const base of bases) {
    const out = await runGit(repositoryRoot, ['diff', '--cached', '--find-renames', '--diff-filter=R', '-z', '--name-status', base])
    if (out) pairs.push(...parseRenamePairs(out))
  }
  return selectUnambiguousRenames(pairs, missingFiles, eligibleTargets)
}

function deduplicatedCode(references: readonly CodeReference[]): CodeReference[] {
  const byKey = new Map<string, CodeReference>()
  for (const reference of references) {
    const key = `${reference.scanner}\0${reference.file}`
    if (!byKey.has(key)) byKey.set(key, reference)
  }
  return [...byKey.values()].sort((left, right) => `${left.file}\0${left.scanner}`.localeCompare(`${right.file}\0${right.scanner}`))
}

async function repointElementCode(
  repositoryRoot: string,
  elements: readonly ArchitectureElement[],
  renames: ReadonlyMap<string, string>,
): Promise<void> {
  for (const element of elements) {
    if (!element.code.some(reference => renames.has(reference.file))) continue
    const nextCode = deduplicatedCode(element.code.map(reference => {
      const renamed = renames.get(reference.file)
      return renamed === undefined ? reference : { ...reference, file: renamed }
    }))
    await upsertCode(repositoryRoot, element.sourceFilename, nextCode)
  }
}

function deduplicatedRelationships(rows: readonly StoredRelationship[]): StoredRelationship[] {
  const byPair = new Map<string, StoredRelationship>()
  for (const row of rows) {
    const key = `${row.authored}\0${row.source}\0${row.target}`
    if (!byPair.has(key)) byPair.set(key, row)
  }
  return [...byPair.values()]
}

async function repointStoredRelationships(
  repositoryRoot: string,
  renames: ReadonlyMap<string, string>,
): Promise<void> {
  const records = await loadArchitecture(repositoryRoot)
  const model = buildArchitectureModel(records.documents)
  const stored = storedRelationships(records.documents, model.elements, (_code, file, message) => {
    throw new Error(`${file}: ${message}`)
  })
  const touchesRename = stored.some(row => renames.has(row.source) || renames.has(row.target))
  if (!touchesRename) return
  const repointed = deduplicatedRelationships(stored.map(row => ({
    ...row,
    source: renames.get(row.source) ?? row.source,
    target: renames.get(row.target) ?? row.target,
  })))
  await saveRelationships(
    repositoryRoot,
    records.documents,
    model.elements,
    stored,
    placeRelationships(repointed, model.elements),
  )
}

function collectMissingAndOwnedFiles(
  repositoryRoot: string,
  elements: readonly ArchitectureElement[],
  connections: readonly RelationshipConnection[],
): { ownedLiveFiles: Set<string>; missingFiles: Set<string> } {
  const elementIds = new Set(elements.map(element => element.id))
  const ownedLiveFiles = new Set<string>()
  const missingFiles = new Set<string>()
  for (const element of elements) {
    for (const reference of element.code) {
      if (existsSync(path.join(repositoryRoot, reference.file))) ownedLiveFiles.add(reference.file)
      else missingFiles.add(reference.file)
    }
  }
  for (const row of connections) {
    for (const endpoint of [row.source, row.target]) {
      if (!elementIds.has(endpoint) && !existsSync(path.join(repositoryRoot, endpoint))) {
        missingFiles.add(endpoint)
      }
    }
  }
  return { ownedLiveFiles, missingFiles }
}

function collectEligibleRenameTargets(
  repositoryRoot: string,
  observations: readonly ScanObservation[],
  ownedLiveFiles: ReadonlySet<string>,
): Set<string> {
  const eligibleTargets = new Set<string>()
  for (const observation of observations) {
    for (const file of observation.files) {
      if (!ownedLiveFiles.has(file.file) && existsSync(path.join(repositoryRoot, file.file))) {
        eligibleTargets.add(file.file)
      }
    }
  }
  return eligibleTargets
}

/** Updates curated `groma.code` entries and stored relationships in place before scan reconciliation when Git recorded a file rename. */
export async function applyGitFileRenames(
  repositoryRoot: string,
  elements: readonly ArchitectureElement[],
  connections: readonly RelationshipConnection[],
  observations: readonly ScanObservation[],
): Promise<Map<string, string>> {
  const { ownedLiveFiles, missingFiles } = collectMissingAndOwnedFiles(repositoryRoot, elements, connections)
  if (missingFiles.size === 0) return new Map()
  const eligibleTargets = collectEligibleRenameTargets(repositoryRoot, observations, ownedLiveFiles)
  const renames = await detectGitFileRenames(repositoryRoot, missingFiles, eligibleTargets)
  if (renames.size === 0) return renames
  await repointElementCode(repositoryRoot, elements, renames)
  await repointStoredRelationships(repositoryRoot, renames)
  return renames
}

function buildSurvivingEndpointPredicate(
  repositoryRoot: string,
  elements: readonly ArchitectureElement[],
  activeScanners: ReadonlySet<string>,
): (endpoint: string) => boolean {
  const elementIds = new Set(elements.map(element => element.id))
  const inactiveFiles = new Set<string>()
  for (const element of elements) {
    for (const ref of element.code) {
      if (!activeScanners.has(ref.scanner)) inactiveFiles.add(ref.file)
    }
  }
  return (endpoint: string) =>
    elementIds.has(endpoint) || inactiveFiles.has(endpoint) || existsSync(path.join(repositoryRoot, endpoint))
}

function groupRowsByOwnerPair(
  elements: readonly ArchitectureElement[],
  rows: readonly RelationshipConnection[],
): Map<string, RelationshipConnection[]> {
  const index = sourceIndex(elements)
  const byPair = new Map<string, RelationshipConnection[]>()
  for (const row of rows) {
    const src = index.owner(row.source) ?? index.resolve(row.source)
    const tgt = index.owner(row.target) ?? index.resolve(row.target)
    if (!src || !tgt) continue
    const key = `${src.id}\0${tgt.id}`
    const bucket = byPair.get(key) ?? []
    bucket.push(row)
    byPair.set(key, bucket)
  }
  return byPair
}

/** Protects only surviving-connection endpoints whose removal from `groma.code` would leave a resolving flow step with zero edges. */
export function flowProtectedFiles(
  repositoryRoot: string,
  flowDocs: readonly ArchitectureDocument[],
  model: ArchitectureModel,
  survivingConnections: readonly RelationshipConnection[],
  activeScanners: ReadonlySet<string>,
): string[] {
  if (flowDocs.length === 0) return []
  const resolving = flowDocs.flatMap(doc => {
    try { return resolveFlows([doc], model) } catch { return [] }
  })
  if (resolving.length === 0) return []
  const survivesNaturally = buildSurvivingEndpointPredicate(repositoryRoot, model.elements, activeScanners)
  const rowsByPair = groupRowsByOwnerPair(model.elements, survivingConnections)
  const stepPairs = new Set(resolving.flatMap(flow => flow.steps.map(step => `${step.source}\0${step.target}`)))
  const files: string[] = []
  for (const pairKey of stepPairs) {
    const pairRows = rowsByPair.get(pairKey) ?? []
    if (pairRows.some(row => survivesNaturally(row.source) && survivesNaturally(row.target))) continue
    for (const row of pairRows) files.push(row.source, row.target)
  }
  return files
}

/** Applies Git file renames before reconciliation and returns the active architecture records and protected file set. */
export async function prepareScanArchitecture(
  repositoryRoot: string,
  observations: readonly ScanObservation[],
): Promise<{ records: ArchitectureRecords; protectedFiles: Set<string> }> {
  let records = await loadArchitecture(repositoryRoot)
  let model = buildArchitectureModel(records.documents)
  const invalid = (_code: string, file: string, message: string): never => {
    throw new Error(`${file}: ${message}`)
  }
  let connections = storedConnections(records.documents, model.elements, invalid)
  const renames = await applyGitFileRenames(repositoryRoot, model.elements, connections, observations)
  if (renames.size > 0) {
    records = await loadArchitecture(repositoryRoot)
    model = buildArchitectureModel(records.documents)
    connections = storedConnections(records.documents, model.elements, invalid)
  }
  const active = new Set(observations.map(observation => observation.scanner.id))
  const retained = connections.filter(row => !row.authored && row.technology.split(', ').some(id => !active.has(id)))
  const surviving = [...retained, ...connections.filter(row => row.authored)]
  const protectedFiles = new Set([
    ...retained.flatMap(row => [row.source, row.target]),
    ...flowProtectedFiles(repositoryRoot, records.flows, model, surviving, active),
  ])
  return { records, protectedFiles }
}
