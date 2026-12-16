import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { loadArchitecture } from '../architecture-reader.ts'
import { annotateArchitecture, loadAnnotatedArchitecture } from '../core.ts'
import { GromaFileSystem } from '../groma-filesystem.ts'
import { directoryIdentity, type ProjectTree } from '../project-discovery.ts'
import { loadProjectProfile } from '../project-profile.ts'
import { superprojectTreeIfConfigured } from '../supergraph.ts'

/** Metadata for one exact Git commit. */
export interface GitRevision {
  id: string
  shortId: string
  date: string
  subject: string
  body: string
  tag?: string
}

export interface GromaRevision extends GitRevision {
  compatible: boolean
}

const MAX_SUBMODULE_DEPTH = 16

function gitEnvironment(isolateGitEnv: boolean): NodeJS.ProcessEnv {
  if (!isolateGitEnv) return process.env
  return Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE)$/i.test(key)),
  )
}

function runGit(arguments_: string[], repositoryRoot: string, isolateGitEnv = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', arguments_, {
      cwd: repositoryRoot,
      env: gitEnvironment(isolateGitEnv),
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const stdout: Buffer[] = []
    let stderr = ''
    child.stdout.on('data', chunk => stdout.push(chunk as Buffer))
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', chunk => {
      stderr += chunk
    })
    child.on('error', reject)
    child.on('close', code => {
      if (code === 0) resolve(Buffer.concat(stdout).toString('utf8'))
      else reject(new Error(stderr.trim() || `git exited ${code}`))
    })
  })
}

/** Resolves the repository's current commit to its full, stable identity. */
export async function currentGitRevision(repositoryRoot: string): Promise<string> {
  return (await runGit(['rev-parse', 'HEAD'], repositoryRoot)).trim()
}

/** Resolves a commit's parent to the full identity used as a comparison base. */
export async function parentGitRevision(
  repositoryRoot: string,
  revisionId: string,
): Promise<string> {
  return (await runGit(['rev-parse', `${revisionId}^`], repositoryRoot)).trim()
}

/** Finds the newest current-branch commit whose subject exactly matches the task convention. */
export async function findGitCommitBySubject(
  repositoryRoot: string,
  subject: string,
): Promise<string | undefined> {
  const output = await runGit(['log', '--format=%H%x00%s%x00'], repositoryRoot)
  const fields = output.split('\0')
  for (let index = 0; index + 1 < fields.length; index += 2) {
    if (fields[index + 1] === subject) return fields[index]!.trimStart()
  }
  return undefined
}

/** The tracked source paths at an exact revision, including metadata without an architecture owner. */
export async function listGitRevisionFiles(
  repositoryRoot: string,
  revisionId: string,
  isolateGitEnv = false,
): Promise<string[]> {
  return (await runGit(['ls-tree', '-r', '--name-only', '-z', revisionId], repositoryRoot, isolateGitEnv))
    .split('\0')
    .filter(Boolean)
}

export type GitFileChanges = Map<string, 'added' | 'modified' | 'removed'>

/** Compare the whole working tree to a commit. Keep the old and new paths of a move for their respective owners. */
export async function changedGitFiles(root: string, revision: string) {
  const [tracked, untracked] = await Promise.all([
    runGit(['--no-optional-locks', 'diff', '--relative', '--name-status', '-z', '--no-renames', revision, '--', '.'], root),
    runGit(['ls-files', '--others', '--exclude-standard', '-z', '--', '.'], root),
  ])
  const changes: GitFileChanges = new Map()
  const fields = tracked.split('\0')
  for (let i = 0; i + 1 < fields.length; i += 2) {
    changes.set(fields[i + 1]!, fields[i] === 'A' ? 'added' : fields[i] === 'D' ? 'removed' : 'modified')
  }
  for (const file of untracked.split('\0').filter(Boolean)) changes.set(file, 'added')
  return changes
}

/** The ./ prefix resolves the path from this project, which can be below the Git root. */
export async function readGitText(
  repositoryRoot: string,
  revisionId: string,
  filename: string,
): Promise<string | undefined> {
  try {
    return await runGit(['show', `${revisionId}:./${filename}`], repositoryRoot)
  } catch {
    return undefined
  }
}

/** A repository whose branch has no commit yet has no history to offer. */
export function hasGitCommits(repositoryRoot: string, isolateGitEnv = false): Promise<boolean> {
  return runGit(['rev-parse', '--verify', '--quiet', 'HEAD'], repositoryRoot, isolateGitEnv)
    .then(() => true, () => false)
}

/** Current-branch commits, newest first, without reading architecture or source files. */
export async function listGitRevisions(repositoryRoot: string): Promise<GitRevision[]> {
  return readRevisionLog(repositoryRoot, [])
}

const REVISION_FORMAT = '--format=%H%x00%h%x00%cI%x00%s%x00%b%x00%(decorate:prefix=,suffix=,separator=%x1f,tag=)%x00'

/**
 * Two commits from older to newer, the order every comparison runs in, for an export, which has no history list to
 * read it from: an ancestor before its descendant. Commits on diverging branches keep their order.
 */
export async function olderFirst(repositoryRoot: string, a: GitRevision, b: GitRevision): Promise<[GitRevision, GitRevision]> {
  const base = (await runGit(['merge-base', a.id, b.id], repositoryRoot)).trim()
  return base === b.id ? [b, a] : [a, b]
}

/** Resolves an explicit export reference, including a commit outside the current branch. */
export async function readGitRevision(
  repositoryRoot: string,
  reference: string,
  isolateGitEnv = false,
): Promise<GitRevision> {
  const id = (await runGit(['rev-parse', '--verify', '--end-of-options', `${reference}^{commit}`], repositoryRoot, isolateGitEnv)).trim()
  const output = await runGit(['log', '-1', '--decorate-refs=refs/tags/*', REVISION_FORMAT, id, '--'], repositoryRoot, isolateGitEnv)
  return parseRevisions(output)[0]!
}

async function readRevisionLog(repositoryRoot: string, paths: string[]): Promise<GitRevision[]> {
  if (!await hasGitCommits(repositoryRoot)) return []
  const output = await runGit([
    'log',
    '--decorate-refs=refs/tags/*',
    REVISION_FORMAT,
    '--', ...paths,
  ], repositoryRoot)
  return parseRevisions(output)
}

function parseRevisions(output: string): GitRevision[] {
  const fields = output.split('\0')
  const revisions: GitRevision[] = []
  for (let index = 0; index + 5 < fields.length; index += 6) {
    const id = fields[index]!.trimStart()
    if (id === '') continue
    const tags = fields[index + 5]!.split('\x1f').map(tag => tag.trim()).filter(Boolean).sort()
    revisions.push({
      id,
      shortId: fields[index + 1]!,
      date: fields[index + 2]!,
      subject: fields[index + 3]!,
      body: fields[index + 4]!.trim(),
      ...(tags[0] === undefined ? {} : { tag: tags[0] }),
    })
  }
  return revisions
}

function trackedMountedProjectPath(
  rootDir: string,
  project: ProjectTree['allProjects'][number],
  gitlinks: readonly string[],
  blobs: readonly SnapshotFile[],
): string | undefined {
  if (!project.found) return undefined
  const rel = path.relative(rootDir, project.root).split(path.sep).join('/')
  if (rel === '' || rel.startsWith('..') || path.posix.isAbsolute(rel)) return undefined
  const enclosingLink = gitlinks.find(link => rel === link || rel.startsWith(`${link}/`))
  if (enclosingLink !== undefined) return enclosingLink
  if (existsSync(path.join(project.root, '.git'))) return undefined
  return blobs.some(blob => blob.path.startsWith(`${rel}/`)) ? rel : undefined
}

/**
 * Returns the tracked Git paths covering a superproject when every mounted project lives inside `repositoryRoot`'s
 * Git tree (as tracked subdirectories or submodule gitlinks), or `undefined` when any project is an untracked checkout.
 */
export async function trackedSuperprojectHistoryPaths(
  repositoryRoot: string,
  tree: ProjectTree,
): Promise<string[] | undefined> {
  if (!await hasGitCommits(repositoryRoot)) return undefined
  const rootDir = (await directoryIdentity(repositoryRoot))?.canonicalRoot ?? path.resolve(repositoryRoot)
  const headTree = await listGitTreeEntries(repositoryRoot, 'HEAD', [])
  const gitlinks = headTree.gitlinks.map(entry => entry.path)
  const paths: string[] = []
  const rootFs = GromaFileSystem.find(repositoryRoot)
  if (rootFs !== undefined) paths.push(rootFs.directory)

  for (const project of tree.allProjects) {
    const trackedPath = trackedMountedProjectPath(rootDir, project, gitlinks, headTree.blobs)
    if (trackedPath === undefined) return undefined
    paths.push(trackedPath)
  }
  return [...new Set(paths)]
}

async function isRevisionCompatible(
  repositoryRoot: string,
  revisionId: string,
  isSuperproject: boolean,
): Promise<boolean> {
  if (isSuperproject) {
    return withGitRevision(repositoryRoot, revisionId, async snapshotRoot => {
      try {
        await loadAnnotatedArchitecture(snapshotRoot)
        return true
      } catch {
        return false
      }
    })
  }
  return withGitGromaRevision(repositoryRoot, revisionId, async snapshotRoot => {
    try {
      if (await loadProjectProfile(snapshotRoot) === undefined) return false
      annotateArchitecture(await loadArchitecture(snapshotRoot))
      return true
    } catch {
      return false
    }
  })
}

/** Current-branch Groma revisions, including commits the current reader cannot open. */
export async function listGromaRevisions(repositoryRoot: string): Promise<GromaRevision[]> {
  const superTree = await superprojectTreeIfConfigured(repositoryRoot)
  let logPaths: string[]
  if (superTree !== undefined) {
    const tracked = await trackedSuperprojectHistoryPaths(repositoryRoot, superTree)
    if (tracked === undefined) return []
    logPaths = tracked
  } else {
    logPaths = [GromaFileSystem.open(repositoryRoot).directory]
  }
  const revisions = await readRevisionLog(repositoryRoot, logPaths)
  const result: GromaRevision[] = []
  // Bound simultaneous snapshot writing and Markdown parsing during startup.
  for (let index = 0; index < revisions.length; index += 4) {
    result.push(...await Promise.all(revisions.slice(index, index + 4).map(async revision => ({
      ...revision,
      compatible: await isRevisionCompatible(repositoryRoot, revision.id, superTree !== undefined),
    }))))
  }
  return result
}

/** One file of a revision snapshot: the path Git records, and the identity and byte length of its stored content. */
interface SnapshotFile {
  path: string
  objectId: string
  size: number
}

interface SnapshotGitlink {
  path: string
  commitId: string
}

async function listGitTreeEntries(
  repositoryRoot: string,
  revisionId: string,
  paths: string[],
  isolateGitEnv = false,
): Promise<{ blobs: SnapshotFile[]; gitlinks: SnapshotGitlink[] }> {
  // Git prints `<mode> <type> <object id> <size>\t<path>` per entry. With -z the path is verbatim and a NUL ends it.
  const entries = await runGit(['ls-tree', '-r', '-l', '-z', revisionId, '--', ...paths], repositoryRoot, isolateGitEnv)
  const blobs: SnapshotFile[] = []
  const gitlinks: SnapshotGitlink[] = []
  for (const entry of entries.split('\0').filter(Boolean)) {
    const tab = entry.indexOf('\t')
    const [, type, objectId, size] = entry.slice(0, tab).split(/ +/)
    const entryPath = entry.slice(tab + 1)
    if (type === 'blob') blobs.push({ path: entryPath, objectId: objectId!, size: Number(size) })
    else if (type === 'commit') gitlinks.push({ path: entryPath, commitId: objectId! })
  }
  return { blobs, gitlinks }
}

/** Reads the submodule commit SHA recorded by `revisionId` at `subPath` (or an ancestor gitlink of `subPath`). */
export async function readGitlinkRevision(
  repositoryRoot: string,
  revisionId: string,
  subPath: string,
): Promise<{ gitlinkPath: string; commitId: string; submoduleRoot: string } | undefined> {
  const { gitlinks } = await listGitTreeEntries(repositoryRoot, revisionId, [])
  const match = gitlinks.find(entry => subPath === entry.path || subPath.startsWith(`${entry.path}/`))
  if (match === undefined) return undefined
  const submoduleRoot = await resolveSubmoduleGitTarget(repositoryRoot, match.path, false)
  return { gitlinkPath: match.path, commitId: match.commitId, submoduleRoot }
}

/** Locates the local Git repository or `.git/modules/<subPath>` object store for a submodule. */
async function resolveSubmoduleGitTarget(
  parentRoot: string,
  subPath: string,
  parentIsolated: boolean,
): Promise<string> {
  const direct = path.join(parentRoot, subPath)
  if (existsSync(path.join(direct, '.git'))) return direct
  const gitDir = (await runGit(['rev-parse', '--absolute-git-dir'], parentRoot, parentIsolated).catch(() => '')).trim()
  if (gitDir !== '') {
    const modulesDir = path.join(gitDir, 'modules', subPath)
    if (existsSync(path.join(modulesDir, 'HEAD'))) return modulesDir
    const worktreeSubdir = path.join(path.dirname(gitDir), subPath)
    if (existsSync(path.join(worktreeSubdir, '.git'))) return worktreeSubdir
  }
  throw new Error(`Submodule ${subPath} is not initialized locally`)
}

/** Regroups a byte stream into consecutive blocks of the given lengths. A stream that ends early yields fewer blocks. */
async function* splitByLength(stream: AsyncIterable<Uint8Array>, lengths: number[]): AsyncGenerator<Buffer> {
  if (lengths.length === 0) return
  let index = 0
  let block = Buffer.alloc(lengths[index]!)
  let filled = 0
  for await (const chunk of stream) {
    let offset = 0
    while (offset < chunk.length) {
      const part = chunk.subarray(offset, offset + block.length - filled)
      block.set(part, filled)
      filled += part.length
      offset += part.length
      if (filled === block.length) {
        yield block
        index += 1
        if (index === lengths.length) return
        block = Buffer.alloc(lengths[index]!)
        filled = 0
      }
    }
  }
}

/** Where a recorded path lands in a snapshot. A path that leaves the snapshot is refused, as Git refuses to check it out. */
function snapshotLocation(snapshotRoot: string, file: string): string {
  const location = path.join(snapshotRoot, file)
  if (!location.startsWith(snapshotRoot + path.sep)) throw new Error(`invalid path '${file}'`)
  return location
}

/**
 * Writes the files into the empty directory `snapshotRoot`. Git hands over each path as text and each content as
 * stored, and Groma writes the file itself, so no archive tool, locale or line-ending setting takes part. A symbolic
 * link is written as Git stores it: a file holding the link's target.
 */
async function writeSnapshotFiles(
  repositoryRoot: string,
  files: SnapshotFile[],
  snapshotRoot: string,
  isolateGitEnv = false,
): Promise<void> {
  if (files.length === 0) return
  const directories = new Set(files.map(file => path.dirname(snapshotLocation(snapshotRoot, file.path))))
  for (const directory of directories) await mkdir(directory, { recursive: true })
  // `git cat-file --batch` answers each object id, in order, with this header line, the content, and a line feed.
  const header = (file: SnapshotFile) => `${file.objectId} blob ${file.size}\n`
  // The listing gave every size, so the length of each answer is known before it arrives.
  const answerLengths = files.map(file => header(file).length + file.size + 1)
  // Not `runGit`: it gives Git no input and decodes its output as text, and file content here is raw bytes.
  const child = Bun.spawn(['git', 'cat-file', '--batch'], {
    cwd: repositoryRoot,
    env: gitEnvironment(isolateGitEnv),
    stdin: Buffer.from(files.map(file => `${file.objectId}\n`).join('')),
    stdout: 'pipe',
    stderr: 'pipe',
  })
  try {
    let written = 0
    for await (const answer of splitByLength(child.stdout, answerLengths)) {
      const file = files[written]!
      const expected = header(file)
      if (answer.toString('latin1', 0, expected.length) !== expected) {
        throw new Error(`Git has no content for ${file.path}`)
      }
      const content = answer.subarray(expected.length, expected.length + file.size)
      await writeFile(snapshotLocation(snapshotRoot, file.path), content)
      written += 1
    }
    if (written < files.length) {
      throw new Error((await new Response(child.stderr).text()).trim() || 'git cat-file ended early')
    }
  } finally {
    // Git has already finished unless writing stopped early.
    child.kill()
  }
}

async function populateGitTree(
  repositoryRoot: string,
  revisionId: string,
  paths: string[],
  snapshotRoot: string,
  isolateGitEnv: boolean,
  depth = 0,
  submoduleLabel?: string,
): Promise<void> {
  if (depth > MAX_SUBMODULE_DEPTH) throw new Error('Submodule nesting exceeds maximum depth')
  let treeEntries: Awaited<ReturnType<typeof listGitTreeEntries>>
  try {
    treeEntries = await listGitTreeEntries(repositoryRoot, revisionId, paths, isolateGitEnv)
  } catch (error) {
    if (submoduleLabel !== undefined) {
      throw new Error(`Submodule ${submoduleLabel} does not have commit ${revisionId.slice(0, 7)} locally`)
    }
    throw error
  }
  await writeSnapshotFiles(repositoryRoot, treeEntries.blobs, snapshotRoot, isolateGitEnv)
  for (const link of treeEntries.gitlinks) {
    const subRepo = await resolveSubmoduleGitTarget(repositoryRoot, link.path, isolateGitEnv)
    const subSnapshot = snapshotLocation(snapshotRoot, link.path)
    await mkdir(subSnapshot, { recursive: true })
    const nextLabel = submoduleLabel === undefined ? link.path : `${submoduleLabel}/${link.path}`
    await populateGitTree(subRepo, link.commitId, [], subSnapshot, true, depth + 1, nextLabel)
  }
}

/** Materializes `revisionId` (including recursive submodule gitlinks) directly into `targetDirectory`. */
export async function writeGitRevisionTo(
  repositoryRoot: string,
  revisionId: string,
  targetDirectory: string,
  isolateGitEnv = false,
): Promise<void> {
  await mkdir(targetDirectory, { recursive: true })
  await populateGitTree(repositoryRoot, revisionId, [], targetDirectory, isolateGitEnv)
}

/**
 * Opens a revision as a temporary directory and always removes it afterwards. The directory holds each requested file
 * under the exact path Git records, with its committed bytes, on every system. The repository itself is only read.
 */
async function withGitTree<T>(
  repositoryRoot: string,
  revisionId: string,
  paths: string[],
  load: (snapshotRoot: string) => Promise<T>,
  isolateGitEnv = false,
): Promise<T> {
  const snapshotRoot = await mkdtemp(path.join(tmpdir(), 'groma-revision-'))
  try {
    await populateGitTree(repositoryRoot, revisionId, paths, snapshotRoot, isolateGitEnv)
    return await load(snapshotRoot)
  } finally {
    await rm(snapshotRoot, { recursive: true, force: true })
  }
}

/** Loads through a complete, temporary repository snapshot and always removes it afterwards. */
export function withGitRevision<T>(
  repositoryRoot: string,
  revisionId: string,
  load: (snapshotRoot: string) => Promise<T>,
  isolateGitEnv = false,
): Promise<T> {
  return withGitTree(repositoryRoot, revisionId, [], load, isolateGitEnv)
}

/** Loads only a commit's Groma Markdown tree for current-contract validation. */
export function withGitGromaRevision<T>(
  repositoryRoot: string,
  revisionId: string,
  load: (snapshotRoot: string) => Promise<T>,
): Promise<T> {
  return withGitTree(
    repositoryRoot,
    revisionId,
    [GromaFileSystem.open(repositoryRoot).directory],
    load,
  )
}
