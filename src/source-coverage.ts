import { repositoryListing } from './repository-listing.ts'
import { exclusion, exclusionPatterns, readGromaConfig, type GromaConfig } from './config.ts'
import { loadScannerRegistry, type FileReaders } from './scanner/registry.ts'

/**
 * The combined list decides, because a later negation can restore a file an earlier pattern hid.
 * The answer then names the last pattern that selected it, which is the one a reader must change.
 */
function excludingPattern(patterns: readonly string[], file: string): string | undefined {
  if (!exclusion(patterns)(file)) return undefined
  return [...patterns].reverse().find(pattern => !pattern.startsWith('!') && exclusion([pattern])(file))
}

/**
 * Why a file has no architecture owner: it is not in the repository, a configured pattern hides it,
 * no enabled scanner reads it, or it waits for a scan by the scanners that read it, being new or detached.
 * A reader whose exclusions hide the file is named with the hiding pattern, and a scanner whose listing fails
 * with its error, beside the other scanners' answer.
 */
export async function missingOwnerReason(repositoryRoot: string, file: string): Promise<string> {
  return (await missingOwnerReasons(repositoryRoot, [file]))[0]!
}

/** Explain a page of files from one set of listings, loading readers only for files they might cover. */
export async function missingOwnerReasons(repositoryRoot: string, files: readonly string[]): Promise<string[]> {
  if (!files.length) return []
  const config = await readGromaConfig(repositoryRoot)
  const listing = await repositoryListing(repositoryRoot, config.useGitignore ?? true)
  const listed = new Set(listing)
  let readers: FileReaders | undefined
  const answers: string[] = []
  for (const file of files) {
    if (!listed.has(file)) {
      answers.push(`unknown target: ${file}; not a repository file`)
      continue
    }
    const pattern = excludingPattern(config.exclude ?? [], file)
    // A scanner's own `!pattern` can restore a file excluded globally.
    const hidden = (id: string) => excludingPattern(exclusionPatterns(config, id), file) !== undefined
    if (pattern !== undefined && config.scanners.every(scanner => hidden(scanner.id))) {
      answers.push(`no owner: ${file}; excluded by config.json pattern ${pattern}`)
      continue
    }
    if (!readers) {
      const registry = await loadScannerRegistry(repositoryRoot)
      readers = await registry.sourceReaders(repositoryRoot, listing)
    }
    answers.push(readerReason(file, config, readers))
  }
  return answers
}

function readerReason(file: string, config: GromaConfig, { byFile, failures }: FileReaders): string {
  const readers = byFile.get(file) ?? []
  const readerPatterns = readers.map(scanner => ({
    scanner, pattern: excludingPattern(exclusionPatterns(config, scanner), file),
  }))
  const waiting = readerPatterns.filter(({ pattern }) => pattern === undefined).map(({ scanner }) => scanner)
  const reasons = [
    ...(waiting.length > 0 ? [`read by ${waiting.join(', ')} and waiting for a scan, so run groma scan`] : []),
    ...readerPatterns.flatMap(({ scanner, pattern }) => pattern === undefined ? [] : [`excluded for ${scanner} by config.json pattern ${pattern}`]),
    ...failures.map(({ scanner, message }) => `${scanner} could not list its sources: ${message}`),
  ]
  return `no owner: ${file}; ${reasons.length > 0 ? reasons.join('; ') : 'no enabled scanner reads it'}`
}
