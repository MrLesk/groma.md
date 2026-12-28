import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { loadArchitecture, savedRecords } from '../architecture-reader.ts'
import { annotateArchitecture, loadAnnotatedArchitecture } from '../core.ts'
import { buildArchitectureModel } from '../architecture-model.ts'
import { findRecordProject, type ProjectTree } from '../project-discovery.ts'
import { loadEffectiveProjectProfile } from '../project-profile.ts'
import { superprojectTreeIfConfigured } from '../supergraph.ts'
import type { GitRevision } from './revisions.ts'
import { changedGitFiles, resolveGitCommit, revisionMarkdown, withGitRevision } from './revisions.ts'
import { compareArchitecture, compareComponents, ownedFiles, type SourceTexts } from './comparison.ts'

/** A working tree stays in place; a commit is read in an isolated temporary snapshot. */
export function atRevision<T>(root: string, revision: GitRevision | null, read: (root: string) => Promise<T>): Promise<T> {
  return revision === null ? read(root) : withGitRevision(root, revision.id, read)
}

export async function readSnapshot(root: string) {
  const [world, project] = await Promise.all([loadAnnotatedArchitecture(root), loadEffectiveProjectProfile(root)])
  if (project === undefined) throw new Error('No Groma architecture in this revision')
  return { world, project }
}

function resolveSnapshotFilePath(snapshotRoot: string, tree: ProjectTree | undefined, file: string): string {
  if (tree !== undefined) {
    const slash = file.indexOf('/')
    if (slash > 0) {
      const key = file.slice(0, slash)
      const slice = findRecordProject(tree, key)
      if (slice !== undefined) return path.join(slice.root, file.slice(slash + 1))
    }
  }
  return path.join(snapshotRoot, file)
}

/** Missing files are meaningful deletions; slice-prefixed supergraph paths resolve to their mounted slice root. */
export async function readSourceTexts(root: string, files: string[]): Promise<SourceTexts> {
  const tree = await superprojectTreeIfConfigured(root)
  return Object.fromEntries(await Promise.all(files.map(async file => {
    try { return [file, await readFile(resolveSnapshotFilePath(root, tree, file), 'utf8')] }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [file, undefined]
      throw error
    }
  })))
}

async function commitId(root: string, ref: string): Promise<string> {
  try {
    return await resolveGitCommit(root, ref)
  } catch (error) {
    const reason = error instanceof Error ? error.message.split('\n')[0] : String(error)
    throw new Error(`Cannot resolve ${ref}: ${reason}`)
  }
}

async function componentSnapshot(root: string, commit?: string) {
  const records = commit === undefined
    ? await loadArchitecture(root)
    : await savedRecords(await revisionMarkdown(root, commit))
  const model = buildArchitectureModel(records.documents)
  const world = annotateArchitecture(records, { model })
  const components = model.elements.filter(element => element.kind === 'component')
  return { world, components }
}

/** Compare HEAD or a chosen commit with the working tree, or two commits in the caller's order. */
export async function readComponentChanges(root: string, from = 'HEAD', to?: string) {
  const start = await commitId(root, from)
  const end = to === undefined ? undefined : await commitId(root, to)
  const [changes, before, after] = await Promise.all([
    changedGitFiles(root, start, end), componentSnapshot(root, start), componentSnapshot(root, end),
  ])
  const components = compareComponents(before.world, after.world, file => ({
    file, status: changes.get(file) ?? 'unchanged',
  }))
  const covered = new Set([...ownedFiles(before.world), ...ownedFiles(after.world)])
  // A requirement or relationship can change without altering the component's summary.
  for (const { id, sourceFilename } of [...before.components, ...after.components]) {
    covered.add(sourceFilename)
    const component = components[id]!
    if (component.status === 'unchanged' && changes.has(sourceFilename)) component.status = 'modified'
  }
  const unowned = [...changes]
    .filter(([file]) => !covered.has(file))
    .map(([file, status]) => ({ file, status }))
    .sort((left, right) => left.file.localeCompare(right.file, 'en'))
  return { components, unowned }
}

/** Read both complete roots while their snapshots exist, including files no longer owned on one side. */
export function readComparison(root: string, from: GitRevision | null, to: GitRevision | null) {
  return atRevision(root, from, beforeRoot => atRevision(root, to, async afterRoot => {
    const [before, after] = await Promise.all([readSnapshot(beforeRoot), readSnapshot(afterRoot)])
    const files = [...new Set([...ownedFiles(before.world), ...ownedFiles(after.world)])]
    const [oldSources, newSources] = await Promise.all([readSourceTexts(beforeRoot, files), readSourceTexts(afterRoot, files)])
    const { world, components, relationships } = compareArchitecture(before.world, after.world, oldSources, newSources)
    return { project: after.project, world, comparison: { from, components, relationships } }
  }))
}
