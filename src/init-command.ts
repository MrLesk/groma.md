import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { hostedBacklogVersion } from '@groma/work-source-backlog'

import { loadArchitecture } from './architecture-reader.ts'
import { backlogInitialized, initializeBacklog } from './work/backlog-cli.ts'
import { createClackInitUi } from './init-command-ui.ts'
import {
  initializeGroma,
  type GromaInitInput,
  type GromaInitResult,
  type GromaInitPrompts,
} from './initialize.ts'
import { gromaInitialization } from './project-state.ts'
import { formatScanSummary, scanRepository } from './scanner.ts'
import { GromaFileSystem, NOT_INITIALIZED, type GromaDirectory } from './groma-filesystem.ts'
import { c4Kind, OKF_VERSION } from './okf-profile.ts'
import { addPlugin } from './plugins/management.ts'
import { readGromaConfig } from './config.ts'
import { setupScanners, type ScannerSetupUi } from './scanner/modules/setup.ts'

export interface InitCommandInput {
  directory?: string
  interactive: boolean
  projectName?: string
  repositoryRoot: string
  /** The caller scans and opens a viewer afterwards, so the wizard skips its scan and viewer questions. */
  opensViewer?: boolean
}

export interface InitCommandUi extends ScannerSetupUi {
  cancel(message: string): void
  confirmUpgrade(): Promise<boolean | undefined>
  confirmInit(): Promise<boolean | undefined>
  confirmOpenWeb(): Promise<boolean | undefined>
  confirmScan(): Promise<boolean | undefined>
  confirmBacklogInstall(): Promise<boolean | undefined>
  directory(): Promise<GromaDirectory | undefined>
  error(message: string): void
  install(message: string, operation: () => Promise<boolean>): Promise<boolean>
  intro(): Promise<void> | void
  note(message: string, title: string): void
  outro(message: string): void
  projectName(current?: string): Promise<string | undefined>
}

export interface RepositoryInitDependencies {
  /** Adds Backlog.md to config.json and installs its CLI when missing. */
  addBacklog(repositoryRoot: string): Promise<void>
  backlogAvailable(): boolean
  backlogInitialized(repositoryRoot: string): Promise<boolean>
  gitInitialized(repositoryRoot: string): Promise<boolean>
  initializeBacklog(repositoryRoot: string, projectName: string): Promise<boolean>
  initializeGit(repositoryRoot: string): Promise<boolean>
}

export interface InitCommandDependencies extends RepositoryInitDependencies {
  error(message: string): void
  output(message: string): void
  scan(repositoryRoot: string): ReturnType<typeof scanRepository>
  setupScanners: typeof setupScanners
  ui: InitCommandUi
}

export interface InitCommandActions {
  openWeb(): Promise<void>
}

export interface RepositoryInitResult extends GromaInitResult {
  /**
   * What became of Backlog.md, which is set up only for a project whose config.json lists it:
   * - `unselected`: config.json lists no work source;
   * - `unavailable`: Backlog.md is listed but the `backlog` CLI is not installed;
   * - `unchanged`, `initialized` or `failed`: Backlog.md is listed and the CLI was asked.
   */
  backlog: 'unselected' | 'unavailable' | 'unchanged' | 'initialized' | 'failed'
}

class InitializationCancelled extends Error {}

const clackUi = createClackInitUi()

async function pathExists(filename: string): Promise<boolean> {
  try {
    await stat(filename)
    return true
  } catch {
    return false
  }
}

async function gitInitialized(repositoryRoot: string): Promise<boolean> {
  if (await pathExists(join(repositoryRoot, '.git'))) return true
  try {
    const child = Bun.spawn(['git', 'rev-parse', '--is-inside-work-tree'], {
      cwd: repositoryRoot,
      stdin: 'ignore',
      stdout: 'ignore',
      stderr: 'ignore',
    })
    return await child.exited === 0
  } catch {
    return false
  }
}

async function initializeGit(repositoryRoot: string): Promise<boolean> {
  try {
    const child = Bun.spawn(['git', 'init', '--quiet'], {
      cwd: repositoryRoot,
      stdin: 'ignore',
      stdout: 'ignore',
      stderr: 'ignore',
    })
    return await child.exited === 0
  } catch {
    return false
  }
}

const defaultDependencies: InitCommandDependencies = {
  addBacklog: async repositoryRoot => { await addPlugin(repositoryRoot, 'backlog') },
  backlogAvailable: () => hostedBacklogVersion() !== undefined || Bun.which('backlog') !== null,
  backlogInitialized,
  error: message => console.error(message),
  gitInitialized,
  initializeBacklog,
  initializeGit,
  output: message => console.log(message),
  scan: scanRepository,
  setupScanners,
  ui: clackUi,
}

function cancelled(): never {
  throw new InitializationCancelled()
}

function interactivePrompts(ui: InitCommandUi): GromaInitPrompts {
  return {
    projectName: async current => await ui.projectName(current) ?? cancelled(),
    directory: async () => await ui.directory() ?? cancelled(),
  }
}

async function ensureGit(
  repositoryRoot: string,
  dependencies: RepositoryInitDependencies,
): Promise<void> {
  if (await dependencies.gitInitialized(repositoryRoot)) return
  if (await dependencies.initializeGit(repositoryRoot)) return
  throw new Error('Could not initialize Git. Groma setup cannot continue.')
}

/** Runs `backlog init` only for a project whose config.json lists Backlog.md. */
async function initializeSelectedBacklog(
  repositoryRoot: string,
  projectName: string,
  dependencies: RepositoryInitDependencies,
): Promise<RepositoryInitResult['backlog']> {
  const config = await readGromaConfig(repositoryRoot)
  if (!config.workSources.some(work => work.id === 'backlog')) return 'unselected'
  if (hostedBacklogVersion()) return 'unchanged'
  if (!dependencies.backlogAvailable()) return 'unavailable'
  if (await dependencies.backlogInitialized(repositoryRoot)) return 'unchanged'
  return await dependencies.initializeBacklog(repositoryRoot, projectName)
    ? 'initialized'
    : 'failed'
}

/** Shared repository setup used by the terminal wizard and browser setup form. */
export async function initializeRepository(
  repositoryRoot: string,
  input: GromaInitInput,
  overrides: Partial<RepositoryInitDependencies> = {},
  prompts?: GromaInitPrompts,
): Promise<RepositoryInitResult> {
  const dependencies = { ...defaultDependencies, ...overrides }
  await ensureGit(repositoryRoot, dependencies)
  const groma = await initializeGroma(repositoryRoot, input, prompts)
  const backlog = await initializeSelectedBacklog(repositoryRoot, groma.projectName, dependencies)
  return { ...groma, backlog }
}

/** What setup offers about Backlog.md: nothing when config.json already lists a work source, else whether its CLI is installed. */
export async function backlogOffer(
  repositoryRoot: string, overrides: Partial<RepositoryInitDependencies> = {},
): Promise<{ installed: boolean } | undefined> {
  if ((await readGromaConfig(repositoryRoot)).workSources.length) return undefined
  return { installed: { ...defaultDependencies, ...overrides }.backlogAvailable() }
}

/** The browser setup's Backlog.md step: adds it, installing its CLI when missing, and initializes it for the project. */
export async function setUpBacklog(
  repositoryRoot: string, projectName: string, overrides: Partial<RepositoryInitDependencies> = {},
): Promise<void> {
  const dependencies = { ...defaultDependencies, ...overrides }
  await dependencies.addBacklog(repositoryRoot)
  if (await initializeSelectedBacklog(repositoryRoot, projectName, dependencies) === 'failed') {
    throw new Error('Could not initialize Backlog.md.')
  }
}

function settingsSummary(projectName: string, directory: GromaDirectory): string {
  return `Project: ${projectName}\nGroma folder: ${directory}/`
}

function commandReminder(ui: InitCommandUi): void {
  ui.note('Run groma web for the browser map.', 'Open Groma later')
}

/**
 * Adds Backlog.md through the plugin flow. An installed CLI makes it part of the project without a question; a missing
 * one is offered for installation, with yes preselected. True when Backlog.md is ready to initialize.
 */
async function chooseBacklog(repositoryRoot: string, dependencies: InitCommandDependencies): Promise<boolean> {
  const ui = dependencies.ui
  const installed = dependencies.backlogAvailable()
  if (!installed) {
    const wanted = await ui.confirmBacklogInstall()
    if (wanted === undefined) cancelled()
    if (!wanted) return false
  }
  let failure = ''
  const added = await ui.install(installed ? 'Adding Backlog.md' : 'Installing Backlog.md', async () => {
    try {
      await dependencies.addBacklog(repositoryRoot)
      return true
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error)
      return false
    }
  })
  if (!added) ui.error(`Could not add Backlog.md. ${failure} Groma setup will continue.`)
  return added
}

/** Adds Backlog.md to a project without a work source, unless the person declines it, and initializes it. */
async function offerBacklog(
  repositoryRoot: string,
  projectName: string,
  dependencies: InitCommandDependencies,
): Promise<RepositoryInitResult['backlog']> {
  if (!await chooseBacklog(repositoryRoot, dependencies)) return 'unselected'
  return initializeSelectedBacklog(repositoryRoot, projectName, dependencies)
}

function reportBacklog(status: RepositoryInitResult['backlog'], ui: InitCommandUi): void {
  if (status === 'unavailable') {
    ui.error('Backlog.md is selected but its CLI is not installed, so it was not initialized. Groma setup will continue.')
  }
  if (status === 'failed') {
    ui.error('Could not initialize Backlog.md. Groma setup will continue.')
  }
}

function completionMessage(
  status: 'initialized' | 'unchanged' | 'updated',
  projectName: string,
): string {
  if (status === 'unchanged') return 'Groma settings unchanged'
  const verb = status === 'updated' ? 'Updated' : 'Initialized'
  return `${verb} Groma project: ${projectName}`
}

/** Offer a first scan and the browser map; a caller that opens its own viewer skips both. */
async function offerFirstScan(
  input: InitCommandInput,
  dependencies: InitCommandDependencies,
  actions: InitCommandActions,
  completed: string,
): Promise<void> {
  const ui = dependencies.ui
  if (input.opensViewer) {
    ui.outro(completed)
    return
  }
  const runScan = await ui.confirmScan()
  if (runScan === undefined) cancelled()
  if (!runScan) {
    commandReminder(ui)
    ui.outro(completed)
    return
  }
  const summary = await dependencies.scan(input.repositoryRoot)
  ui.note(formatScanSummary(summary), 'First scan complete')
  const openWeb = await ui.confirmOpenWeb()
  if (openWeb === undefined) cancelled()
  commandReminder(ui)
  ui.outro(completed)
  if (openWeb) await actions.openWeb()
}

async function hasObservedComponents(repositoryRoot: string): Promise<boolean> {
  const records = await loadArchitecture(repositoryRoot)
  return records.documents.some(document => c4Kind(document.frontmatter.type) === 'component')
}

async function announceFormatChange(input: InitCommandInput, dependencies: InitCommandDependencies): Promise<boolean> {
  const filesystem = GromaFileSystem.find(input.repositoryRoot)
  if (!await filesystem?.needsOkfUpgrade()) return false
  const change = `Open Knowledge Format (OKF) 0.2 → ${OKF_VERSION}`
  const warning = `Groma 1.0 cannot read OKF ${OKF_VERSION}. Update other readers before sharing.`
  if (input.interactive) {
    dependencies.ui.note(warning, change)
    if (!await dependencies.ui.confirmUpgrade()) cancelled()
  } else {
    dependencies.output(`${change}\n${warning}`)
  }
  return true
}

export async function runInitCommand(
  input: InitCommandInput,
  actions: InitCommandActions,
  overrides: Partial<InitCommandDependencies> = {},
): Promise<'cancelled' | 'completed'> {
  const dependencies = { ...defaultDependencies, ...overrides }
  const ui = dependencies.ui
  try {
    if (input.interactive) await ui.intro()
    const upgrade = await announceFormatChange(input, dependencies)
    const result = await initializeRepository(
      input.repositoryRoot,
      { projectName: input.projectName, directory: input.directory },
      overrides,
      input.interactive ? interactivePrompts(ui) : undefined,
    )
    const completed = completionMessage(result.status, result.projectName)
      + (upgrade ? ` (OKF ${OKF_VERSION})` : '')
    if (!input.interactive) {
      dependencies.output(completed)
      dependencies.output(`Groma folder: ${result.directory}/`)
      await dependencies.setupScanners(input.repositoryRoot, false, ui, dependencies.output)
      return 'completed'
    }

    ui.note(settingsSummary(result.projectName, result.directory), 'Groma settings')
    // Running init again on a finished project keeps its choices: it adds no Backlog.md, no scanner, and does not scan.
    if (result.status !== 'initialized' && await hasObservedComponents(input.repositoryRoot)) {
      reportBacklog(result.backlog, ui)
      ui.outro(completed)
      return 'completed'
    }
    const backlog = result.backlog === 'unselected'
      ? await offerBacklog(input.repositoryRoot, result.projectName, dependencies)
      : result.backlog
    reportBacklog(backlog, ui)
    if (!await dependencies.setupScanners(input.repositoryRoot, true, ui, dependencies.output)) cancelled()
    await offerFirstScan(input, dependencies, actions, completed)
    return 'completed'
  } catch (error) {
    if (!(error instanceof InitializationCancelled)) throw error
    if (input.interactive) ui.cancel('Initialization cancelled.')
    return 'cancelled'
  }
}

export type FirstRunOutcome = 'ready' | 'declined' | 'missing' | 'cancelled'

/**
 * The terminal viewer's setup entry. Nothing to do when the project records exist;
 * one sentence and a failure without a TTY; on a TTY, the offer to run the init wizard.
 */
export async function ensureInitialized(
  input: InitCommandInput,
  overrides: Partial<InitCommandDependencies> = {},
): Promise<FirstRunOutcome> {
  if (gromaInitialization(input.repositoryRoot).initialized) return 'ready'
  const dependencies = { ...defaultDependencies, ...overrides }
  if (!input.interactive) {
    dependencies.error(NOT_INITIALIZED)
    return 'missing'
  }
  const wanted = await dependencies.ui.confirmInit()
  if (wanted === undefined) {
    dependencies.ui.cancel('Initialization cancelled.')
    return 'cancelled'
  }
  if (!wanted) {
    dependencies.output('Run groma init when you are ready.')
    return 'declined'
  }
  const outcome = await runInitCommand(input, { openWeb: async () => undefined }, overrides)
  return outcome === 'completed' ? 'ready' : 'cancelled'
}
