import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { isPluginId, readGromaConfig, type ConfiguredTheme, type GromaConfig } from '../config.ts'
import { bundledTheme, bundledThemes } from './bundled.ts'
import { AUTO_THEME, themeDefinition, type ThemeDefinition } from './definition.ts'

/** What a project enables while config.json has no themes list: every bundled theme. */
const defaultThemes: readonly ConfiguredTheme[] = bundledThemes.map(theme => ({ id: theme.id }))

/** The theme entries a configuration has in effect: its themes list, or the default. The one place that rule lives. */
export function themeEntries(config: GromaConfig): readonly ConfiguredTheme[] {
  return config.themes ?? defaultThemes
}

/** Derives a theme id from a `*.theme.json` or `*.json` path (`./backlog-dark.theme.json` is `backlog-dark`). */
export function themeIdFromFile(filename: string): string {
  if (!filename.endsWith('.json')) throw new Error(`theme file must end with .json: ${filename}`)
  const id = path.basename(filename, '.json').replace(/\.theme$/, '')
  if (!isPluginId(id) || id === AUTO_THEME) {
    throw new Error(`a theme file name must be lowercase kebab-case, such as midnight.theme.json, and not ${AUTO_THEME}: ${filename}`)
  }
  return id
}

/** Reads and validates one external theme JSON file without touching config.json. */
export async function loadThemeFile(filename: string, baseDir = process.cwd()): Promise<ThemeDefinition> {
  const id = themeIdFromFile(filename)
  let text: string
  try {
    text = await readFile(path.resolve(baseDir, filename), 'utf8')
  } catch {
    throw new Error(`theme file is missing: ${filename}`)
  }
  return themeDefinition(id, parsedThemeFile(text, filename), filename)
}

/** Reads and validates ephemeral session theme files in order, keeping the last definition for any repeated id. */
export async function loadThemeFiles(
  themeFiles: readonly string[] | undefined,
  baseDir = process.cwd(),
): Promise<ThemeDefinition[]> {
  if (!themeFiles?.length) return []
  const loaded = await Promise.all(themeFiles.map(file => loadThemeFile(file, baseDir)))
  const merged = new Map<string, ThemeDefinition>()
  for (const theme of loaded) merged.set(theme.id, theme)
  return [...merged.values()]
}

/** One enabled theme: the bundled one of that id, or the definition in the entry's file. */
export async function loadTheme(repositoryRoot: string, entry: ConfiguredTheme): Promise<ThemeDefinition> {
  if (entry.source === undefined) {
    const bundled = bundledTheme(entry.id)
    if (bundled === undefined) throw new Error(`config.json lists the theme ${entry.id} without a source, and groma.md bundles no theme of that id`)
    return bundled
  }
  let text: string
  try {
    text = await readFile(path.resolve(repositoryRoot, entry.source), 'utf8')
  } catch {
    throw new Error(`theme file is missing: ${entry.source}`)
  }
  return themeDefinition(entry.id, parsedThemeFile(text, entry.source), entry.source)
}

/** The value a theme file holds. A slip in its JSON names the file, because a project can have several theme files. */
function parsedThemeFile(text: string, source: string): unknown {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new Error(`${source}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** The themes a project enables in config.json order, plus any ephemeral session theme files. */
export async function loadThemes(repositoryRoot: string, themeFiles?: readonly string[]): Promise<ThemeDefinition[]> {
  const configured = await Promise.all(
    themeEntries(await readGromaConfig(repositoryRoot)).map(entry => loadTheme(repositoryRoot, entry)),
  )
  const extra = await loadThemeFiles(themeFiles, repositoryRoot)
  if (extra.length === 0) return configured
  const extraIds = new Set(extra.map(theme => theme.id))
  return [...configured.filter(theme => !extraIds.has(theme.id)), ...extra]
}
