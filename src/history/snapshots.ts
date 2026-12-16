import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { loadArchitecture, readRecords } from '../architecture-reader.ts'
import { annotateArchitecture, loadAnnotatedArchitecture } from '../core.ts'
import { GromaFileSystem } from '../groma-filesystem.ts'
import { parsedDocument } from '../markdown-emitter.ts'
import { c4Kind } from '../okf-profile.ts'
import { findRecordProject, type ProjectTree } from '../project-discovery.ts'
import { loadEffectiveProjectProfile } from '../project-profile.ts'
import { superprojectTreeIfConfigured } from '../supergraph.ts'
import type { ArchitectureDocument, ArchitectureRecords } from '../types.ts'
import type { GitFileChanges, GitRevision } from './revisions.ts'
import { changedGitFiles, readGitRevision, readGitText, withGitRevision } from './revisions.ts'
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

/** Reuse unchanged Markdown and read the previous versions of changed records without checking out a snapshot. */
async function recordsAtCommit(
  fs: GromaFileSystem, revision: string, current: ArchitectureRecords, changes: GitFileChanges,
) {
  const saved = new Map<string, ArchitectureDocument | undefined>()
  const documents = [...current.documents, ...current.groups, ...current.flows, ...current.drafts]
  for (const document of documents) saved.set(fs.relative(document.sourceFilename), document)
  for (const [file, status] of changes) {
    if (!file.startsWith(`${fs.directory}/`) || !file.endsWith('.md')) continue
    const name = fs.relative(file)
    if (name.startsWith('assets/')) continue
    if (status === 'added') saved.delete(name)
    else saved.set(name, undefined)
  }
  return readRecords([...saved.keys()], async name => {
    const existing = saved.get(name)
    if (existing) return existing
    const file = fs.sourceFilename(name)
    const source = await readGitText(fs.repositoryRoot, revision, `./${file}`)
    if (source === undefined) throw new Error(`Cannot read ${file} at ${revision}`)
    return parsedDocument(file, source)
  })
}

/** A plain review needs only Git's file statuses and the two sets of component records. */
export async function workingTreeChanges(root: string, reference: string) {
  const revision = await readGitRevision(root, reference).catch(error => {
    throw new Error(`Cannot resolve ${reference}: ${error.message.split('\n')[0]}`)
  })
  const fs = GromaFileSystem.open(root)
  return fs.withRead(async () => {
    const [changes, current] = await Promise.all([changedGitFiles(root, revision.id), loadArchitecture(root)])
    const previous = await recordsAtCommit(fs, revision.id, current, changes)
    const before = annotateArchitecture(previous)
    const after = annotateArchitecture(current)
    const components = compareComponents(before, after, file => ({ file, status: changes.get(file) ?? 'unchanged' }))
    // Count a component's Markdown once, as a change to the component itself.
    const covered = new Set([...ownedFiles(before), ...ownedFiles(after)])
    for (const record of [...previous.documents, ...current.documents]) {
      if (c4Kind(record.frontmatter.type) === 'component') covered.add(record.sourceFilename)
    }
    const unowned = [...changes]
      .filter(([file]) => !covered.has(file))
      .map(([file, status]) => ({ file, status }))
      .sort((left, right) => left.file.localeCompare(right.file, 'en'))
    return { components, unowned }
  })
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
