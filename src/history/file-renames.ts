import { existsSync } from 'node:fs'
import path from 'node:path'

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
    stderr: 'ignore',
    stdin: 'ignore',
    env: { ...isolatedGitEnv(), GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1' },
  })
  const [code, stdout] = await Promise.all([child.exited, new Response(child.stdout).text()])
  return code === 0 ? stdout : undefined
}

// NUL-separated name-status records contain one path for a deletion and two for a rename.
function* fileMoves(output: string) {
  const fields = output.split('\0')
  for (let i = 0; i < fields.length - 1;) {
    const status = fields[i++]
    const from = fields[i++]
    const to = status?.startsWith('R') ? fields[i++] : undefined
    if (from) yield { from, to }
  }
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
    for (const { from, to } of fileMoves(out ?? '')) {
      if (to) pairs.push({ from, to })
    }
  }
  return selectUnambiguousRenames(pairs, missingFiles, eligibleTargets)
}

type FileMoves = ReadonlyMap<string, string | undefined>

/** Git lists the newest changes first. Only changes after a rename can affect its destination. */
function movesBySource(output: string) {
  const moves = new Map<string, string | undefined>()
  for (const { from, to } of fileMoves(output)) {
    if (!to || moves.has(from)) {
      // A deletion or a repeated source leaves no single destination for the original task.
      moves.set(from, undefined)
    } else {
      moves.set(from, moves.has(to) ? moves.get(to) : to)
    }
  }
  return moves
}

function currentPath(original: string, committed: FileMoves, staged: FileMoves): string | undefined {
  // The index is the final change. A source used in both histories is ambiguous.
  if (staged.has(original)) return committed.has(original) ? undefined : staged.get(original)
  const target = committed.get(original)
  return target && staged.has(target) ? staged.get(target) : target
}

function missingFile(root: string, file: string): boolean {
  if (path.isAbsolute(file) || file.split(/[\\/]/).includes('..')) return false
  return !existsSync(path.join(root, file))
}

/** Read one history per checkout and commit. The staging area can change between task updates. */
export function taskFileHistory(root: string) {
  let history: { head: string; moves: FileMoves } | undefined
  // A mounted project may be a tracked subdirectory of its parent checkout.
  const flags = ['--relative', '--find-renames', '--diff-filter=RD', '-z', '--name-status']

  async function checkoutMoves() {
    const head = (await runGit(root, ['rev-parse', '--verify', 'HEAD']))?.trim()
    if (!head) return
    if (history?.head !== head) {
      const log = await runGit(root, ['log', '--first-parent', '--format=', ...flags, head])
      if (log === undefined) return
      history = { head, moves: movesBySource(log) }
    }
    const index = await runGit(root, ['diff', '--cached', ...flags, head])
    if (index === undefined) return
    return { committed: history.moves, staged: movesBySource(index) }
  }

  return async (files: ReadonlySet<string>) => {
    const result = new Map<string, string>()
    if (!files.size) return result
    const missing = [...files].filter(file => missingFile(root, file))
    if (!missing.length) return result

    const moves = await checkoutMoves()
    if (!moves) return result
    const { committed, staged } = moves
    for (const file of missing) {
      const target = currentPath(file, committed, staged)
      if (target && existsSync(path.join(root, target))) result.set(file, target)
    }
    return result
  }
}
