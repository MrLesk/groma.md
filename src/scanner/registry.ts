import { pathToFileURL } from 'node:url'

import type { ScannerPlugin, ScannerSettings, ScanObservation } from '@groma/scanner'

import { repositoryListing } from '../repository-listing.ts'
import { exclusion, readGromaConfig, type GromaConfig } from '../config.ts'
import { configuredScannerModules } from './modules/inventory.ts'
import { configuredSelection, selectedFiles, type ScannerSelection } from './modules/selection.ts'
import type {
  FoundScannerModule,
  ScannerResolutionOptions,
} from './modules/inventory.ts'
import { officialScannerCatalog } from './modules/official-catalog.ts'
import { discoverScanners } from './modules/discovery.ts'
import { compileWatchPatterns } from './watch-patterns.ts'

export class ScannerFailure extends Error {
  readonly scanner: string
  constructor(scanner: string, cause: unknown) {
    super(`${scanner}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause })
    this.scanner = scanner
  }
}

export interface ScannerRegistry {
  readonly scannerIds: readonly string[]
  /** Whether files Git ignores stay out of every scan. */
  readonly useGitignore: boolean
  collectObservations(
    repositoryRoot: string,
    changedFiles?: readonly string[],
    onScan?: (event: ScanEvent) => void,
    signal?: AbortSignal,
  ): Promise<ScanBatch>
  watchesFile(relativePath: string): boolean
  /** List the readers of repository files before exclusions, in scanner ID order, without scanning. */
  sourceReaders(repositoryRoot: string, listing: readonly string[]): Promise<FileReaders>
}

/** One scanner invocation starts once, may report progress details, and ends on success or failure; skipped scanners emit none. */
export type ScanEvent =
  | { scanner: string; type: 'start' | 'end' }
  | { scanner: string; type: 'progress'; detail: string }

export interface FileReaders {
  byFile: Map<string, string[]>
  /** Each scanner whose listing threw, with the first line of its error. */
  failures: { scanner: string; message: string }[]
}


export interface ScanBatch {
  observations: ScanObservation[]
  failures: ScannerFailure[]
}

/**
 * A configured scanner as the host runs it: its plugin with this project's settings, and its selection, the files its
 * include list names less the ones the global exclusions and then its own name.
 */
export interface ConfiguredPlugin extends ScannerSelection {
  plugin: ScannerPlugin
  settings?: ScannerSettings
}


function scannerPlugin(value: unknown, expectedId: string): ScannerPlugin {
  if (value === null || typeof value !== 'object') {
    throw new Error(`scanner ${expectedId} must export one default ScannerPlugin object`)
  }
  const candidate = value as Partial<ScannerPlugin>
  if (candidate.id !== expectedId) {
    throw new Error(`scanner ${expectedId} default export has id ${String(candidate.id)}`)
  }
  if (typeof candidate.scan !== 'function') throw new Error(`scanner ${expectedId} must export a scan function`)
  return candidate as ScannerPlugin
}

export async function importScanner(entry: string, id: string): Promise<ScannerPlugin> {
  const module: unknown = await import(pathToFileURL(entry).href)
  const exported = module as { default?: unknown }
  return scannerPlugin(exported.default, id)
}

/** A found scanner ready to run in this project, for scans and readiness checks alike. */
export async function configuredPlugin(module: FoundScannerModule, config: GromaConfig): Promise<ConfiguredPlugin> {
  return {
    plugin: await importScanner(module.entry, module.id),
    ...(module.settings === undefined ? {} : { settings: module.settings }),
    ...configuredSelection(config, module.id),
  }
}

/** Whether a scanner has nothing to read: its include list names repository files and its exclusions name all of them. */
export function allExcluded(listing: readonly string[], scanner: ScannerSelection): boolean {
  const candidates = listing.filter(scanner.included)
  return candidates.length > 0 && candidates.every(scanner.excluded)
}

function excludeEvidence(
  observation: ScanObservation,
  excluded: (file: string) => boolean,
): ScanObservation | undefined {
  const files = observation.files.filter(file => !excluded(file.file))
  if (files.length === observation.files.length && !observation.entryPoints?.some(entry => excluded(entry.file) || excluded(entry.declaration))) return observation
  if (files.length === 0) return undefined
  const paths = new Set(files.map(file => file.file))
  const rootIds = new Set(files.flatMap(file => file.roots))
  const byId = new Map(observation.roots.map(root => [root.id, root]))
  for (const id of rootIds) {
    const parent = byId.get(id)?.parent
    if (parent !== undefined) rootIds.add(parent)
  }
  const roots = observation.roots.filter(root => rootIds.has(root.id))
  const operations = observation.operations?.filter(operation => paths.has(operation.file))
  const operationIds = new Set(operations?.map(operation => operation.id))
  const httpFacts = <Fact extends { operation: string }>(facts: Fact[]) => facts.filter(fact => operationIds.has(fact.operation))
  // Drop the whole claim: pruning targets could turn an uncertain call into a certain one.
  const invocations = observation.invocations?.filter(invocation => {
    return operationIds.has(invocation.source)
      && invocation.targets.every(target => operationIds.has(target))
      && (invocation.binding === undefined || paths.has(invocation.binding.file))
  })
  return {
    ...observation, files, roots,
    ...(observation.sourceUnits === undefined ? {} : {
      sourceUnits: observation.sourceUnits.filter(unit => paths.has(unit.primary))
        .map(unit => ({ ...unit, files: unit.files.filter(file => paths.has(file)) })),
    }),
    ...(observation.entryPoints === undefined ? {} : {
      entryPoints: observation.entryPoints.filter(entry => !excluded(entry.file) && !excluded(entry.declaration))
        .map(entry => ({ ...entry, files: entry.files.filter(file => paths.has(file)) }))
        .filter(entry => entry.files.length > 0),
    }),
    ...(operations === undefined ? {} : { operations, invocations }),
    // An excluded file is outside the architecture, so its endpoints stop competing for a request.
    // A remaining match can become unique; that follows the exclusion, unlike a pruned call target.
    ...(observation.httpEndpoints && { httpEndpoints: httpFacts(observation.httpEndpoints) }),
    ...(observation.httpRequests && { httpRequests: httpFacts(observation.httpRequests) }),
  }
}

export async function loadScannerRegistry(
  repositoryRoot: string,
  options: ScannerResolutionOptions = {},
): Promise<ScannerRegistry> {
  const config = await readGromaConfig(repositoryRoot)
  const globallyExcluded = exclusion(config.exclude ?? [])
  const modules = await configuredScannerModules(repositoryRoot, options)
  const found = modules.filter((module): module is FoundScannerModule => module.status === 'found')
  const proposal = found.some(module => module.discovery?.compatibility)
    ? await discoverScanners(repositoryRoot, options) : undefined
  const blocked = new Set(proposal?.recommendations.filter(item => item.status === 'incompatible').map(item => item.id))
  const scanners = await Promise.all(found.filter(module => !blocked.has(module.id)).map(module =>
    configuredPlugin(module, config).catch((error: unknown): ConfiguredPlugin => ({
      // A failed import reads no file, so no change triggers it. Retry/settings reload the registry.
      plugin: { id: module.id, async scan() { throw error } },
      included: () => false, excluded: () => false,
    }))))
  const registry = createScannerRegistry(scanners, config.useGitignore ?? true)
  const discovery = compileWatchPatterns([
    ...officialScannerCatalog.flatMap(scanner => scanner.rules.flatMap(rule => rule.files)),
    ...found.flatMap(module => module.discovery?.rules.flatMap(rule => rule.files) ?? []),
  ])
  return { ...registry, watchesFile: file => registry.watchesFile(file) || (!globallyExcluded(file) && discovery(file)) }
}

function firstLine(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).split('\n')[0]!
}

async function runSelectedScanner(
  root: string,
  listing: readonly string[],
  scanner: ConfiguredPlugin,
  onScan: ((event: ScanEvent) => void) | undefined,
  signal: AbortSignal | undefined,
): Promise<ScanObservation | undefined> {
  const { plugin, settings = {}, excluded } = scanner
  if (allExcluded(listing, scanner)) return undefined
  signal?.throwIfAborted()
  try {
    onScan?.({ scanner: plugin.id, type: 'start' })
    const result = await plugin.scan(root, settings, selectedFiles(listing, scanner), {
      signal,
      reportProgress(detail) {
        const trimmed = detail.trim()
        if (trimmed) onScan?.({ scanner: plugin.id, type: 'progress', detail: trimmed })
      },
    })
    return result && excludeEvidence(result, excluded)
  } finally {
    onScan?.({ scanner: plugin.id, type: 'end' })
  }
}

function collectScanFailures(
  selected: readonly ConfiguredPlugin[],
  results: readonly PromiseSettledResult<void>[],
  observations: Map<ConfiguredPlugin, ScanObservation>,
  signal: AbortSignal | undefined,
): ScannerFailure[] {
  if (signal?.aborted) return []
  const failures: ScannerFailure[] = []
  for (const [index, result] of results.entries()) {
    if (result.status !== 'rejected') continue
    const scanner = selected[index]!
    observations.delete(scanner)
    failures.push(new ScannerFailure(scanner.plugin.id, result.reason))
  }
  return failures
}

/**
 * One source session retains complete evidence between selective rescans. Each scanner reads, is triggered by and
 * reports only the files of its selection.
 */
export function createScannerRegistry(scanners: readonly ConfiguredPlugin[], useGitignore = true): ScannerRegistry {
  const observations = new Map<ConfiguredPlugin, ScanObservation>()
  const pending = new Set(scanners)
  const reads = (scanner: ConfiguredPlugin) => (file: string) => scanner.included(file) && !scanner.excluded(file)
  return {
    scannerIds: scanners.map(({ plugin }) => plugin.id),
    useGitignore,
    async sourceReaders(root, listing) {
      const answer: FileReaders = { byFile: new Map(), failures: [] }
      const byId = [...scanners].sort((left, right) => (left.plugin.id < right.plugin.id ? -1 : 1))
      const listings = await Promise.allSettled(byId.map(async ({ plugin, settings = {}, included }) =>
        await plugin.listSourceFiles?.(root, settings, listing.filter(included))))
      for (const [index, result] of listings.entries()) {
        const scanner = byId[index]!.plugin.id
        if (result.status === 'rejected') {
          answer.failures.push({ scanner, message: firstLine(result.reason) })
          continue
        }
        for (const file of result.value ?? []) {
          const readers = answer.byFile.get(file) ?? []
          readers.push(scanner)
          answer.byFile.set(file, readers)
        }
      }
      return answer
    },
    watchesFile(relativePath) {
      return scanners.some(scanner => reads(scanner)(relativePath))
    },
    async collectObservations(root, changedFiles, onScan, signal) {
      for (const scanner of scanners) {
        if (!changedFiles || changedFiles.some(reads(scanner))) pending.add(scanner)
      }
      const selected = [...pending]
      // A collection with no scanner to run reads no repository listing, so it needs no Git repository.
      const listing = selected.length ? await repositoryListing(root, useGitignore) : []
      // Every scanner finishes before a failure surfaces, so none keeps a child process in the repository.
      const results = await Promise.allSettled(selected.map(async scanner => {
        const observation = await runSelectedScanner(root, listing, scanner, onScan, signal)
        if (observation) observations.set(scanner, observation)
        else observations.delete(scanner)
        pending.delete(scanner)
      }))
      const failures = collectScanFailures(selected, results, observations, signal)
      return {
        observations: scanners.map(scanner => observations.get(scanner)).filter(observation => observation !== undefined),
        failures,
      }
    },
  }
}
