import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { readGromaConfig } from '../config.ts'
import { GromaFileSystem } from '../groma-filesystem.ts'
import { directoryIdentity, findRecordProject, type MountedProject, type ProjectTree } from '../project-discovery.ts'
import { repositoryListing } from '../repository-listing.ts'
import { splitSupergraphId, superprojectTreeIfConfigured } from '../supergraph.ts'
import type { AnnotatedArchitectureModel, ArchitectureGraph } from '../types.ts'
import { readSnapshotCodeStructure, type CodeFile } from '../viewers/source/structure.ts'
import {
  hasGitCommits,
  listGitRevisionFiles,
  olderFirst,
  readGitlinkRevision,
  readGitRevision,
  trackedSuperprojectHistoryPaths,
  withGitRevision,
  writeGitRevisionTo,
  type GitRevision,
} from './revisions.ts'

export type RevisionOptionInput = string | readonly string[]

interface ParsedRevisionSpec {
  bare?: string
  entries?: Map<string, string>
  labels: string[]
}

export interface ResolvedSliceRevision {
  targetRoot: string
  revision: string | null
  isolateGitEnv: boolean
  subPathPrefix?: string
}

export interface MaterializedExportSide {
  revision: GitRevision | null
  sliceRevisions: ReadonlyMap<string, string>
  withSnapshot<T>(load: (snapshotRoot: string) => Promise<T>): Promise<T>
}

export interface ExportRevisionPlan {
  revisions: GitRevision[]
  from?: MaterializedExportSide
  to: MaterializedExportSide
}

/** The folder to read a project key's files from; the opened root's for its own key or a key it does not mount. */
export function resolveSliceRoot(tree: ProjectTree | undefined, fallbackRoot: string, sliceKey: string | undefined): string {
  if (tree === undefined || sliceKey === undefined || sliceKey === 'root') return fallbackRoot
  return findRecordProject(tree, sliceKey)?.root ?? fallbackRoot
}

export function stripSlicePrefix(sliceKey: string | undefined, file: string): string {
  if (sliceKey === undefined) return file
  const prefix = `${sliceKey}/`
  return file.startsWith(prefix) ? file.slice(prefix.length) : file
}

export function localSliceGraph(world: ArchitectureGraph, sliceKey: string | undefined): ArchitectureGraph {
  if (sliceKey === undefined) return world
  return {
    ...world,
    elements: world.elements.map(element => ({
      ...element,
      code: element.code.map(ref => ({ ...ref, file: stripSlicePrefix(sliceKey, ref.file) })),
    })),
  }
}

/** Translates a superproject commit SHA and slice key into the child repository root and commit SHA to inspect. */
export async function resolveSupergraphSliceRevision(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  superRevision: string | null,
  sliceKey: string | undefined,
): Promise<ResolvedSliceRevision> {
  if (tree === undefined || sliceKey === undefined || sliceKey === 'root') {
    return { targetRoot: repositoryRoot, revision: superRevision, isolateGitEnv: false }
  }
  const slice = findRecordProject(tree, sliceKey)
  if (slice === undefined) {
    return { targetRoot: repositoryRoot, revision: superRevision, isolateGitEnv: false }
  }
  if (superRevision === null) {
    return { targetRoot: slice.root, revision: null, isolateGitEnv: true }
  }
  const rootDir = (await directoryIdentity(repositoryRoot))?.canonicalRoot ?? path.resolve(repositoryRoot)
  const subPath = path.relative(rootDir, slice.root).split(path.sep).join('/')
  const link = await readGitlinkRevision(repositoryRoot, superRevision, subPath)
  if (link !== undefined) {
    const nested = subPath === link.gitlinkPath ? undefined : subPath.slice(link.gitlinkPath.length + 1)
    return {
      targetRoot: link.submoduleRoot,
      revision: link.commitId,
      isolateGitEnv: true,
      ...(nested === undefined ? {} : { subPathPrefix: nested }),
    }
  }
  return { targetRoot: repositoryRoot, revision: superRevision, isolateGitEnv: false, subPathPrefix: subPath }
}

async function outlineSliceSourceFiles(liveSliceRoot: string, resolved: ResolvedSliceRevision): Promise<string[]> {
  const config = await readGromaConfig(liveSliceRoot)
  if (config.scanners.length === 0) return []
  if (resolved.revision === null) return repositoryListing(liveSliceRoot, config.useGitignore ?? true)
  const files = await listGitRevisionFiles(resolved.targetRoot, resolved.revision, resolved.isolateGitEnv)
  if (resolved.subPathPrefix === undefined) return files
  const prefix = `${resolved.subPathPrefix}/`
  return files.filter(file => file.startsWith(prefix)).map(file => file.slice(prefix.length))
}

/** Reads one component's code outline on a single-project or supergraph map at `revision` (or working tree). */
export async function readElementOutlineAtRevision(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  world: ArchitectureGraph,
  revision: string | null,
  elementId: string,
): Promise<readonly CodeFile[] | undefined> {
  const sliceKey = tree === undefined ? undefined : splitSupergraphId(elementId).projectKey
  const liveSliceRoot = resolveSliceRoot(tree, repositoryRoot, sliceKey)
  const resolved = await resolveSupergraphSliceRevision(repositoryRoot, tree, revision, sliceKey)
  const sourceFiles = await outlineSliceSourceFiles(liveSliceRoot, resolved)
  const localWorld = localSliceGraph(world, sliceKey)
  const load = (snapshotRoot: string) => {
    const snapDir = resolved.subPathPrefix === undefined ? snapshotRoot : path.join(snapshotRoot, resolved.subPathPrefix)
    return readSnapshotCodeStructure(liveSliceRoot, snapDir, localWorld, elementId, sourceFiles)
  }
  const files = resolved.revision === null
    ? await load(liveSliceRoot)
    : await withGitRevision(resolved.targetRoot, resolved.revision, load, resolved.isolateGitEnv)
  if (files === undefined || sliceKey === undefined) return files
  return files.map(entry => ({ ...entry, file: `${sliceKey}/${entry.file}` }))
}

async function resolveExportOutlineFiles(
  liveRepositoryRoot: string,
  liveTree: ProjectTree | undefined,
  sliceKey: string | undefined,
  defaultRevision: string | null,
  sliceRevisions: ReadonlyMap<string, string> | undefined,
): Promise<string[]> {
  const liveSliceRoot = resolveSliceRoot(liveTree, liveRepositoryRoot, sliceKey)
  const cacheKey = sliceKey ?? 'root'
  const pinned = sliceRevisions?.get(cacheKey)
  const resolved = pinned !== undefined
    ? { targetRoot: liveSliceRoot, revision: pinned, isolateGitEnv: sliceKey !== undefined }
    : await resolveSupergraphSliceRevision(liveRepositoryRoot, liveTree, defaultRevision, sliceKey)
  return outlineSliceSourceFiles(liveSliceRoot, resolved).catch(() => [])
}

/** Reads component code outlines across an already-materialized single-project or multi-repository snapshot. */
export async function readSnapshotOutlines(
  liveRepositoryRoot: string,
  snapshotRoot: string,
  world: AnnotatedArchitectureModel,
  defaultRevision: string | null,
  sliceRevisions?: ReadonlyMap<string, string>,
): Promise<{ element: string; files: CodeFile[] }[]> {
  const snapshotTree = await superprojectTreeIfConfigured(snapshotRoot)
  const liveTree = snapshotTree === undefined ? undefined : await superprojectTreeIfConfigured(liveRepositoryRoot)
  const sourceCache = new Map<string, Promise<string[]>>()
  const code: { element: string; files: CodeFile[] }[] = []

  for (const element of world.elements) {
    if (element.kind !== 'component') continue
    const sliceKey = snapshotTree === undefined ? undefined : splitSupergraphId(element.representationId).projectKey
    const cacheKey = sliceKey ?? 'root'
    let filesPromise = sourceCache.get(cacheKey)
    if (filesPromise === undefined) {
      filesPromise = resolveExportOutlineFiles(liveRepositoryRoot, liveTree, sliceKey, defaultRevision, sliceRevisions)
      sourceCache.set(cacheKey, filesPromise)
    }
    const localFiles = await readSnapshotCodeStructure(
      resolveSliceRoot(liveTree, liveRepositoryRoot, sliceKey),
      resolveSliceRoot(snapshotTree, snapshotRoot, sliceKey),
      localSliceGraph(world, sliceKey),
      element.representationId,
      await filesPromise,
    ) ?? []
    const files = sliceKey === undefined
      ? localFiles
      : localFiles.map(entry => ({ ...entry, file: `${sliceKey}/${entry.file}` }))
    code.push({ element: element.representationId, files })
  }
  return code
}

function splitSpecTokens(raw: RevisionOptionInput | undefined): string[] {
  if (raw === undefined) return []
  const items = typeof raw === 'string' ? [raw] : raw
  return items.flatMap(item => item.split(',')).map(token => token.trim()).filter(Boolean)
}

function parseRevisionSpec(raw: RevisionOptionInput | undefined): ParsedRevisionSpec | undefined {
  const tokens = splitSpecTokens(raw)
  if (tokens.length === 0) return undefined
  if (tokens.length === 1 && !tokens[0]!.includes('=')) {
    return { bare: tokens[0]!, labels: [tokens[0]!] }
  }
  const entries = new Map<string, string>()
  const labels: string[] = []
  for (const token of tokens) {
    const eq = token.indexOf('=')
    const key = eq > 0 ? token.slice(0, eq).trim() : ''
    const ref = eq > 0 ? token.slice(eq + 1).trim() : ''
    if (key === '' || ref === '') {
      throw new Error(`Invalid revision specification "${token}"; expected <project>=<commit>`)
    }
    if (entries.has(key)) {
      throw new Error(`Duplicate project "${key}" in revision specification`)
    }
    entries.set(key, ref)
    labels.push(`${key}@${ref}`)
  }
  return { entries, labels }
}

function commonAncestorDirectory(directories: readonly string[]): string {
  const splitParts = directories.map(dir => path.resolve(dir).split(path.sep))
  const first = splitParts[0]!
  let shared = first.length
  for (const parts of splitParts.slice(1)) {
    let index = 0
    while (index < shared && index < parts.length && parts[index] === first[index]) index += 1
    shared = index
  }
  if (shared === 0) throw new Error('Mounted repositories must share a filesystem root for snapshot export')
  const joined = first.slice(0, shared).join(path.sep)
  return joined === '' ? path.sep : joined
}

async function copyGromaBundleIfPresent(sourceRoot: string, destinationRoot: string): Promise<void> {
  const fs = GromaFileSystem.find(sourceRoot)
  if (fs === undefined) return
  const targetDir = path.join(destinationRoot, fs.directory)
  if (existsSync(targetDir)) return
  await mkdir(destinationRoot, { recursive: true })
  await cp(path.join(sourceRoot, fs.directory), targetDir, { recursive: true })
}

function assertKnownSpecProjects(entries: ReadonlyMap<string, string>, tree: ProjectTree): void {
  const valid = new Set(['root', ...tree.allProjects.map(project => project.key)])
  for (const key of entries.keys()) {
    if (!valid.has(key)) {
      const listed = tree.allProjects.map(project => project.key).join(', ')
      throw new Error(`Unknown project "${key}" in revision specification; available projects: ${listed}`)
    }
  }
}

async function resolveOptionalNodeRevision(
  nodeRoot: string,
  nodeKey: string,
  explicitRef: string | undefined,
  fallbackRef: string,
  isolateGitEnv: boolean,
): Promise<GitRevision | undefined> {
  const hasOwnGitMarker = existsSync(path.join(nodeRoot, '.git')) || (!isolateGitEnv && Boolean(process.env.GIT_DIR))
  const hasGit = hasOwnGitMarker && await hasGitCommits(nodeRoot, isolateGitEnv)
  if (!hasGit) {
    if (explicitRef !== undefined) throw new Error(`Project "${nodeKey}" has no Git commits to export`)
    return undefined
  }
  return readGitRevision(nodeRoot, explicitRef ?? fallbackRef, isolateGitEnv)
}

function synthesizeTupleRevision(
  labels: readonly string[],
  ordered: readonly [string, GitRevision][],
): GitRevision {
  const canonical = [...ordered]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, rev]) => `${key}=${rev.id}`)
    .join('\n')
  const id = createHash('sha1').update(canonical).digest('hex')
  const dates = ordered.map(([, rev]) => rev.date).sort()
  const latestDate = dates.at(-1) ?? new Date(0).toISOString()
  const body = ordered.map(([key, rev]) => `${key}: ${rev.shortId} - ${rev.subject}`).join('\n')
  return { id, shortId: id.slice(0, 7), date: latestDate, subject: labels.join(', '), body }
}

async function resolveProjectTuple(
  repositoryRoot: string,
  tree: ProjectTree,
  spec: ParsedRevisionSpec,
): Promise<{
  revision: GitRevision
  rootRevision?: GitRevision
  projectRevisions: Map<string, { project: MountedProject; revision: GitRevision }>
}> {
  const entries = spec.entries ?? new Map<string, string>()
  assertKnownSpecProjects(entries, tree)
  const fallbackRef = spec.bare ?? 'HEAD'
  const rootRevision = await resolveOptionalNodeRevision(repositoryRoot, 'root', entries.get('root'), fallbackRef, false)

  const projectRevisions = new Map<string, { project: MountedProject; revision: GitRevision }>()
  for (const project of tree.allProjects) {
    if (!project.found) throw new Error(`Folder not found: ${project.root}`)
    const resolved = await resolveOptionalNodeRevision(project.root, project.key, entries.get(project.key), fallbackRef, true)
    if (resolved !== undefined) projectRevisions.set(project.key, { project, revision: resolved })
  }
  if (rootRevision === undefined && projectRevisions.size === 0) {
    throw new Error('No mounted project has Git commits to export')
  }

  const ordered: [string, GitRevision][] = [
    ...(rootRevision === undefined ? [] : [['root', rootRevision] as [string, GitRevision]]),
    ...[...projectRevisions.entries()].map(([key, item]): [string, GitRevision] => [key, item.revision]),
  ]
  return {
    revision: synthesizeTupleRevision(spec.labels, ordered),
    rootRevision,
    projectRevisions,
  }
}

async function withMaterializedTuple<T>(
  repositoryRoot: string,
  tree: ProjectTree,
  tuple: Awaited<ReturnType<typeof resolveProjectTuple>>,
  load: (snapshotRoot: string) => Promise<T>,
): Promise<T> {
  const canonicalRoot = (await directoryIdentity(repositoryRoot))?.canonicalRoot ?? path.resolve(repositoryRoot)
  const allDirs = [canonicalRoot, ...tree.allProjects.map(project => project.root)]
  const ancestor = commonAncestorDirectory(allDirs)
  const tempBase = await mkdtemp(path.join(tmpdir(), 'groma-super-rev-'))
  const slotOf = (dir: string) => path.join(tempBase, path.relative(ancestor, dir))

  try {
    const tempSuperRoot = slotOf(canonicalRoot)
    if (tuple.rootRevision !== undefined) {
      await writeGitRevisionTo(repositoryRoot, tuple.rootRevision.id, tempSuperRoot, false)
    } else {
      await copyGromaBundleIfPresent(canonicalRoot, tempSuperRoot)
    }

    for (const project of tree.allProjects) {
      const targetSlot = slotOf(project.root)
      const pinned = tuple.projectRevisions.get(project.key)
      if (pinned !== undefined) {
        await rm(targetSlot, { recursive: true, force: true })
        await writeGitRevisionTo(project.root, pinned.revision.id, targetSlot, true)
      } else {
        await copyGromaBundleIfPresent(project.root, targetSlot)
      }
    }
    return await load(tempSuperRoot)
  } finally {
    await rm(tempBase, { recursive: true, force: true })
  }
}

function singleRevisionSide(repositoryRoot: string, revision: GitRevision | null): MaterializedExportSide {
  return {
    revision,
    sliceRevisions: new Map(),
    withSnapshot: load => revision === null ? load(repositoryRoot) : withGitRevision(repositoryRoot, revision.id, load),
  }
}

function tupleRevisionSide(
  repositoryRoot: string,
  tree: ProjectTree,
  tuple: Awaited<ReturnType<typeof resolveProjectTuple>>,
): MaterializedExportSide {
  const sliceRevisions = new Map<string, string>()
  if (tuple.rootRevision !== undefined) sliceRevisions.set('root', tuple.rootRevision.id)
  for (const [key, item] of tuple.projectRevisions) sliceRevisions.set(key, item.revision.id)
  return {
    revision: tuple.revision,
    sliceRevisions,
    withSnapshot: load => withMaterializedTuple(repositoryRoot, tree, tuple, load),
  }
}

async function planBareCommitExport(
  repositoryRoot: string,
  toRef: string,
  fromRef?: string,
): Promise<ExportRevisionPlan> {
  const to = await readGitRevision(repositoryRoot, toRef)
  if (fromRef === undefined) return { revisions: [to], to: singleRevisionSide(repositoryRoot, to) }
  const from = await readGitRevision(repositoryRoot, fromRef)
  if (from.id === to.id) throw new Error('Choose two different commits')
  const [older, newer] = await olderFirst(repositoryRoot, from, to)
  return {
    revisions: [older, newer],
    from: singleRevisionSide(repositoryRoot, older),
    to: singleRevisionSide(repositoryRoot, newer),
  }
}

/** Plans working-tree, single-commit, git-submodule, or multi-repo `<project>=<commit>` exports. */
export async function planExportRevisions(
  repositoryRoot: string,
  options: { revision?: RevisionOptionInput; from?: RevisionOptionInput },
): Promise<ExportRevisionPlan> {
  const toSpec = parseRevisionSpec(options.revision)
  const fromSpec = parseRevisionSpec(options.from)
  if (fromSpec !== undefined && toSpec === undefined) {
    throw new Error('--from requires --revision; comparison exports need two commits')
  }
  if (toSpec === undefined) {
    return { revisions: [], to: singleRevisionSide(repositoryRoot, null) }
  }

  const superTree = await superprojectTreeIfConfigured(repositoryRoot)
  const usesProjectEntries = toSpec.entries !== undefined || fromSpec?.entries !== undefined

  if (superTree === undefined) {
    if (usesProjectEntries) {
      throw new Error('Per-project <project>=<commit> revisions require a superproject with configured projects')
    }
    return planBareCommitExport(repositoryRoot, toSpec.bare!, fromSpec?.bare)
  }

  if (!usesProjectEntries) {
    const tracked = await trackedSuperprojectHistoryPaths(repositoryRoot, superTree)
    if (tracked === undefined) {
      throw new Error('This superproject mounts independent repositories; specify commits per project with <project>=<commit>')
    }
    return planBareCommitExport(repositoryRoot, toSpec.bare!, fromSpec?.bare)
  }

  const toTuple = await resolveProjectTuple(repositoryRoot, superTree, toSpec)
  if (fromSpec === undefined) {
    return { revisions: [toTuple.revision], to: tupleRevisionSide(repositoryRoot, superTree, toTuple) }
  }
  const fromTuple = await resolveProjectTuple(repositoryRoot, superTree, fromSpec)
  if (fromTuple.revision.id === toTuple.revision.id) {
    throw new Error('Choose two different commits')
  }
  return {
    revisions: [fromTuple.revision, toTuple.revision],
    from: tupleRevisionSide(repositoryRoot, superTree, fromTuple),
    to: tupleRevisionSide(repositoryRoot, superTree, toTuple),
  }
}
