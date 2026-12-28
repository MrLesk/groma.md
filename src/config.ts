import path from 'node:path'
import type { ScannerSettings } from '@groma/scanner'
import { backlogPlugin } from '@groma/work-source-backlog'
import ignore from 'ignore'
import { GromaFileSystem } from './groma-filesystem.ts'
import { AUTO_THEME } from './themes/definition.ts'

export interface ConfiguredScanner {
  id: string
  source: string
  settings?: ScannerSettings
  /** Git ignore patterns naming the files this scanner reads; adding the scanner writes the globs its package declares. */
  include: string[]
  /** Git ignore patterns for this scanner alone, applied after the global list; adding the scanner writes its declared defaults. */
  exclude?: string[]
}

/** A work source ships inside groma.md, so its entry has no source. */
export interface ConfiguredWorkSource {
  /** The bundled work source, such as `backlog`. */
  id: string
  /** The lowest version of the work source's command-line tool this project uses, raised when someone updates it. */
  version: string
}

/** A UI theme the project enables: a bundled theme by its id, or a theme file by its repository-relative source. */
export interface ConfiguredTheme {
  id: string
  /** The theme's JSON file, relative to the repository root; absent for a theme that ships inside groma.md. */
  source?: string
}

/**
 * config.json as the application holds it: the project's one groma.md configuration. Every plugin section is present,
 * empty when the project uses nothing of that kind.
 */
export interface GromaConfig {
  scanners: ConfiguredScanner[]
  /** At most one in this revision. */
  workSources: ConfiguredWorkSource[]
  /** Child Groma project directories, as relative paths from this repository root. */
  projects?: string[]
  /** The UI themes the picker offers, in order; absent means every bundled theme. */
  themes?: ConfiguredTheme[]
  /** Git ignore patterns every scanner leaves out; Groma never writes them. */
  exclude?: string[]
  /** Whether files Git ignores stay out of every scan; true unless set to false. */
  useGitignore?: boolean
  /** Check for npm scanner updates in the background; true unless set to false. */
  automaticUpdates?: boolean
  /** The host name or address `groma web` listens on; `defaultWebHost` unless set. */
  webHost?: string
}

/** Where `groma web` listens when config.json sets no `webHost`: this computer only. */
export const defaultWebHost = '127.0.0.1'

/** The port `groma web` listens on unless `--port` names another. */
export const defaultWebPort = 4747

const pluginId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Whether text can be a plugin id: lowercase kebab-case. */
export function isPluginId(value: string): boolean {
  return pluginId.test(value)
}

/** An exact semantic version, as config.json records every plugin version. */
export const exactVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

/** A JSON value holding a list of strings, such as patterns. */
export function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

/** A scanner's exclusions in the order they apply: the global list, then the scanner's own. */
export function exclusionPatterns(config: GromaConfig, scanner: string): string[] {
  return [...config.exclude ?? [], ...config.scanners.find(entry => entry.id === scanner)?.exclude ?? []]
}

/**
 * Whether a list of Git ignore patterns names a repository file, where the last matching pattern decides, so a later
 * `!pattern` takes a file back. A path outside the repository is never named.
 */
function patternMatcher(list: readonly string[]): (file: string) => boolean {
  const matcher = ignore({ ignorecase: false }).add([...list])
  return file => {
    const relative = file.split(path.sep).join('/')
    return !relative.startsWith('../') && !path.isAbsolute(relative) && matcher.ignores(relative)
  }
}

/** Whether a repository file is excluded, where the last matching pattern decides, so a later `!pattern` restores a file. */
export function exclusion(list: readonly string[]): (file: string) => boolean {
  return patternMatcher(list)
}

/** Whether a scanner's include list names a repository file as one it reads. */
export function inclusion(list: readonly string[]): (file: string) => boolean {
  return patternMatcher(list)
}


function configuredScanner(
  value: unknown,
  index: number,
  sourceFilename: string,
): ConfiguredScanner {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${sourceFilename} scanners[${index}] must be an object`)
  }
  const candidate = value as Record<string, unknown>
  const fields = Object.keys(candidate)
  if (fields.some(field => !['id', 'source', 'settings', 'include', 'exclude'].includes(field))) {
    throw new Error(`${sourceFilename} scanners[${index}] must contain id, source and include, and optionally settings and exclude`)
  }
  if (!stringArray(candidate.include)) {
    throw new Error(`${sourceFilename} scanners[${index}].include must be an array of strings naming the files the scanner reads`)
  }
  if (candidate.exclude !== undefined && !stringArray(candidate.exclude)) {
    throw new Error(`${sourceFilename} scanners[${index}].exclude must be an array of strings`)
  }
  if (candidate.settings !== undefined && (candidate.settings === null
    || typeof candidate.settings !== 'object' || Array.isArray(candidate.settings))) {
    throw new Error(`${sourceFilename} scanners[${index}].settings must be an object`)
  }
  if (typeof candidate.id !== 'string' || !pluginId.test(candidate.id)) {
    throw new Error(`${sourceFilename} scanners[${index}].id must be lowercase kebab-case`)
  }
  if (typeof candidate.source !== 'string' || candidate.source.trim() === '') {
    throw new Error(`${sourceFilename} scanners[${index}].source must be non-empty`)
  }
  return { id: candidate.id, source: candidate.source,
    ...(candidate.settings === undefined ? {} : { settings: candidate.settings as ScannerSettings }),
    include: candidate.include,
    ...(candidate.exclude === undefined ? {} : { exclude: candidate.exclude }),
  }
}

function configuredWorkSources(value: unknown, filename: string): ConfiguredWorkSource[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error(`${filename} workSources must be an array`)
  if (value.length > 1) throw new Error(`${filename} supports at most one work source; remove one before adding another`)
  return value.map(entry => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)
      || Object.keys(entry).some(key => !['id', 'version'].includes(key))) {
      throw new Error(`${filename} workSources entries must contain only id and version`)
    }
    if (typeof entry.id !== 'string' || !pluginId.test(entry.id)) {
      throw new Error(`${filename} workSources id must be lowercase kebab-case`)
    }
    if (typeof entry.version !== 'string' || !exactVersion.test(entry.version)) {
      throw new Error(`${filename} workSources version must be an exact version such as 1.2.3`)
    }
    return { id: entry.id, version: entry.version }
  })
}

function configuredThemes(value: unknown, filename: string): ConfiguredTheme[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${filename} themes must be an array with at least one theme`)
  return value.map(entry => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)
      || Object.keys(entry).some(key => !['id', 'source'].includes(key))) {
      throw new Error(`${filename} themes entries must contain id, and source for a theme file`)
    }
    if (typeof entry.id !== 'string' || !pluginId.test(entry.id)) {
      throw new Error(`${filename} themes id must be lowercase kebab-case`)
    }
    if (entry.id === AUTO_THEME) throw new Error(`${filename} themes id ${AUTO_THEME} is reserved for following the system appearance`)
    if (entry.source !== undefined && (typeof entry.source !== 'string' || entry.source.trim() === '')) {
      throw new Error(`${filename} themes source must be non-empty`)
    }
    return { id: entry.id, ...(entry.source === undefined ? {} : { source: entry.source }) }
  })
}

function configuredScanners(values: unknown[], sourceFilename: string): ConfiguredScanner[] {
  const scanners = values.map((scanner, index) => {
    return configuredScanner(scanner, index, sourceFilename)
  })
  const sources = new Set<string>()
  for (const scanner of scanners) {
    if (sources.has(scanner.source)) {
      throw new Error(`duplicate configured scanner source: ${scanner.source}`)
    }
    sources.add(scanner.source)
  }
  return scanners.sort((left, right) => left.id.localeCompare(right.id))
}

/** Removing and updating address a plugin by id alone, so one id names one entry across every section. */
function requireUniqueIds(plugins: readonly { id: string }[], sourceFilename: string): void {
  const ids = new Set<string>()
  for (const { id } of plugins) {
    if (ids.has(id)) throw new Error(`${sourceFilename} uses plugin id ${id} more than once; an id names one plugin across all sections`)
    ids.add(id)
  }
}

/** Optional project switches keep their defaults when absent. */
function configuredBoolean(value: unknown, filename: string, field: string): boolean | undefined {
  if (value !== undefined && typeof value !== 'boolean') throw new Error(`${filename} ${field} must be true or false`)
  return value
}

/** An empty host would make the server listen on every address of this computer, so it is not accepted. */
function configuredWebHost(value: unknown, filename: string): string | undefined {
  if (value !== undefined && (typeof value !== 'string' || value.trim() === '')) {
    throw new Error(`${filename} webHost must be a host name or address`)
  }
  return value
}

/** Child project paths stay relative to the repository so config.json works across checkouts, and each folder is listed once. */
function configuredProjects(value: unknown, filename: string, repositoryRoot: string): string[] | undefined {
  if (value === undefined) return undefined
  if (!stringArray(value)) throw new Error(`${filename} projects must be an array of relative folder paths`)
  const seen = new Set<string>()
  const entries: string[] = []
  for (const raw of value) {
    const trimmed = raw.trim()
    if (trimmed === '' || path.isAbsolute(trimmed)) {
      throw new Error(`${filename} projects entries must be non-empty relative paths, got ${JSON.stringify(raw)}`)
    }
    const resolved = path.resolve(repositoryRoot, trimmed)
    if (resolved === path.resolve(repositoryRoot)) {
      throw new Error(`${filename} projects cannot list its own folder (${raw})`)
    }
    if (seen.has(resolved)) {
      throw new Error(`${filename} lists the folder ${raw} more than once`)
    }
    seen.add(resolved)
    entries.push(trimmed)
  }
  return entries.length === 0 ? undefined : entries
}

const allowedConfigKeys = new Set([
  'scanners',
  'workSources',
  'projects',
  'themes',
  'exclude',
  'useGitignore',
  'automaticUpdates',
  'webHost',
])

function requireConfigShape(value: unknown, sourceFilename: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${sourceFilename} must be an object`)
  }
  const config = value as Record<string, unknown>
  const invalidKey = Object.keys(config).some(key => !allowedConfigKeys.has(key))
  const invalidScanners = config.scanners !== undefined && !Array.isArray(config.scanners)
  const missingBoth = config.scanners === undefined && config.projects === undefined
  if (invalidKey || invalidScanners || missingBoth) {
    throw new Error(`${sourceFilename} must contain a scanners or projects array, and optionally workSources, themes, exclude, useGitignore, automaticUpdates and webHost`)
  }
  if (config.exclude !== undefined && !stringArray(config.exclude)) {
    throw new Error(`${sourceFilename} exclude must be an array of strings`)
  }
  return config
}

function parseGromaConfig(
  source: string,
  sourceFilename: string,
  repositoryRoot: string,
): GromaConfig {
  const config = requireConfigShape(JSON.parse(source), sourceFilename)
  const useGitignore = configuredBoolean(config.useGitignore, sourceFilename, 'useGitignore')
  const automaticUpdates = configuredBoolean(config.automaticUpdates, sourceFilename, 'automaticUpdates')
  const webHost = configuredWebHost(config.webHost, sourceFilename)
  const workSources = configuredWorkSources(config.workSources, sourceFilename)
  const projects = configuredProjects(config.projects, sourceFilename, repositoryRoot)
  const scanners = configuredScanners((config.scanners as unknown[] | undefined) ?? [], sourceFilename)
  const themes = configuredThemes(config.themes, sourceFilename)
  requireUniqueIds([...scanners, ...workSources, ...themes ?? []], sourceFilename)
  return {
    scanners,
    workSources,
    ...(projects === undefined ? {} : { projects }),
    ...(themes === undefined ? {} : { themes }),
    ...(config.exclude === undefined ? {} : { exclude: config.exclude as string[] }),
    ...(useGitignore === undefined ? {} : { useGitignore }),
    ...(automaticUpdates === undefined ? {} : { automaticUpdates }),
    ...(webHost === undefined ? {} : { webHost }),
  }
}

export async function readGromaConfig(repositoryRoot: string): Promise<GromaConfig> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  return filesystem.withRead(async () => {
    if (filesystem.exists('config.json')) {
      return parseGromaConfig(await filesystem.read('config.json'), filesystem.sourceFilename('config.json'), filesystem.repositoryRoot)
    }
    if (!filesystem.exists('scanners.json')) return { scanners: [], workSources: [] }

    // Before config.json, an installed Backlog CLI enabled tasks without a recorded selection.
    const config = parseGromaConfig(await filesystem.read('scanners.json'), filesystem.sourceFilename('scanners.json'), filesystem.repositoryRoot)
    if (!config.scanners.some(scanner => scanner.id === 'backlog')) {
      const backlog = await backlogPlugin.readiness()
      config.workSources = backlog.status === 'found' ? [{ id: 'backlog', version: backlog.version }] : []
    }
    return config
  })
}

/** Saves config.json in one key order, and only when the parser accepts it: every rule of the file has that one owner. */
export async function writeGromaConfig(
  repositoryRoot: string,
  config: GromaConfig,
): Promise<void> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  const text = `${JSON.stringify({
    scanners: [...config.scanners].sort((left, right) => left.id.localeCompare(right.id)),
    workSources: config.workSources,
    ...(config.projects === undefined || config.projects.length === 0 ? {} : { projects: config.projects }),
    ...(config.themes === undefined ? {} : { themes: config.themes }),
    ...(config.exclude === undefined ? {} : { exclude: config.exclude }),
    ...(config.useGitignore === undefined ? {} : { useGitignore: config.useGitignore }),
    ...(config.automaticUpdates === undefined ? {} : { automaticUpdates: config.automaticUpdates }),
    ...(config.webHost === undefined ? {} : { webHost: config.webHost }),
  }, null, 2)}\n`
  parseGromaConfig(text, filesystem.sourceFilename('config.json'), filesystem.repositoryRoot)
  await filesystem.write('config.json', text)
}

/** Apply one plugin/settings change to the latest config under the existing project lock, after any downloads. */
export async function updateGromaConfig(
  repositoryRoot: string,
  change: (config: GromaConfig) => GromaConfig | undefined,
): Promise<boolean> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  return filesystem.withAccess(async () => {
    const upgradesLegacy = !filesystem.exists('config.json') && filesystem.exists('scanners.json')
    const next = change(await readGromaConfig(repositoryRoot))
    if (next === undefined) return false
    await writeGromaConfig(repositoryRoot, next)
    if (upgradesLegacy) await filesystem.removeSource(filesystem.sourceFilename('scanners.json'))
    return true
  })
}

/**
 * Writes the default `webHost` into config.json so that the setting is visible there. A value the file already sets
 * is kept.
 */
export async function recordDefaultWebHost(repositoryRoot: string): Promise<void> {
  await updateGromaConfig(repositoryRoot, config => ({ webHost: defaultWebHost, ...config }))
}
