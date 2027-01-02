#!/usr/bin/env bun

import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { Command, Option } from 'commander'
import { confirm } from '@clack/prompts'
import packageJson from '../package.json' with { type: 'json' }

import { agentGuideNames, firstScanAgentNote, readAgentGuide, refreshAgentInstructions } from './agent-instructions.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { openBrowserForPerson } from './browser-launch.ts'
import { stopOnSignal } from './cli-lifecycle.ts'
import { commanderSuggestion } from './command-suggestion.ts'
import { defaultWebPort } from './config.ts'
import { awaitsCuration, firstScanHint, firstScanTitle } from './empty-world.ts'
import { ensureInitialized, runInitCommand } from './init-command.ts'
import { humanInstructionGuide } from './instructions.ts'
import { listWindowRequested, parseListWindow, printListPage, withListWindowOptions, type ListWindow } from './list-window.ts'
import { crossProjectDrift, reviewRepositoryLinks } from './lint-drift.ts'
import type { SupergraphSliceElements } from './supergraph-links.ts'
import type { ScanSummary, StaleRelationship } from './types.ts'
import { registerLintCommand } from './lint-command.ts'
import { registerPluginCommands } from './plugins/cli.ts'
import { registerProjectCommands, resolveCommandRoot } from './project-cli.ts'
import { findGromaRoot } from './project-discovery.ts'
import { registerScannerCommands } from './scanner/cli.ts'
import { formatScanReport, scanRepository, watchScan } from './scanner.ts'
import { superprojectTreeIfConfigured } from './supergraph.ts'
import { parseTags } from './tags.ts'
import type { TagFocus } from './tag-selection.ts'
import { startBackgroundScannerUpdates } from './scanner/background-updates.ts'
import { renderPlainWelcome, startWelcome } from './welcome.ts'
import { registerWriteCommands } from './write-commands.ts'
import type { WebListening } from './viewers/web/server.ts'
import type { WelcomeActionId, WelcomeScreen } from './welcome.ts'

const program = new Command()

/**
 * Standard input and standard output are both a terminal, as when a person types the command, so prompts can be
 * answered and a browser can open. Backlog.md, and agents and scripts that run commands without a terminal, redirect at
 * least one of them.
 */
function interactiveTerminal(): boolean {
  return process.stdin.isTTY === true && process.stdout.isTTY === true
}

/** How `groma web` starts. */
interface WebStartOptions {
  port?: number
  host?: string
  /** False for --no-scan. */
  scan: boolean
  /** False for --no-open. */
  open: boolean
  themeFiles?: readonly string[]
}

/**
 * Every start of `groma web` prints through here: the address, then on standard error the warning the server gives
 * when its host lets other computers use it. A person at a terminal then gets the map in the browser, while the
 * initial scan still runs.
 */
function announceWeb({ url, networkWarning }: WebListening, open: boolean): void {
  console.log(`groma web at ${url}`)
  if (networkWarning !== undefined) console.error(networkWarning)
  openBrowserForPerson(url, { open, interactiveTerminal: interactiveTerminal() })
}

function selectedInOption(): string | undefined {
  return program.opts().in
}

/**
 * Starts `groma web` for the discovered project or superproject, respecting `--in <project>` when provided.
 */
async function startWeb({ port, host, scan, open, themeFiles }: WebStartOptions) {
  const root = await resolveCommandRoot(process.cwd(), selectedInOption())
  const resolvedThemeFiles = themeFiles?.map(file => path.resolve(file))
  const { startWebViewer } = await import('./viewers/web/server.ts')
  return startWebViewer(root, {
    port, host, scan, themeFiles: resolvedThemeFiles, onListening: listening => announceWeb(listening, open),
  })
}

async function startWebOnNextPort(port: number, options: WebStartOptions) {
  while (true) {
    try {
      return await startWeb({ ...options, port: ++port })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
    }
  }
}

async function openWeb(options: WebStartOptions): Promise<void> {
  try {
    let viewer: { close: () => Promise<void> }
    try {
      viewer = await startWeb(options)
    } catch (error) {
      if (options.port === 0 || (error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
      const message = error instanceof Error ? error.message : String(error)
      if (!interactiveTerminal()) throw new Error(`${message} Run groma web --port 0 to use an available port.`)
      const accepted = await confirm({
        message: `${message} Use the next available port? (y/n)`,
        initialValue: false,
      })
      if (accepted !== true) return
      viewer = await startWebOnNextPort(options.port ?? defaultWebPort, options)
    }
    const stop = stopOnSignal(() => viewer.close())
    process.on('SIGHUP', stop)
    // Backlog holds the write end even through the npm launcher. Its exit closes the pipe.
    if (process.env.GROMA_WORK_STDIN === '1') process.stdin.once('end', stop).resume()
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}

async function continueWhenReady(repositoryRoot: string, interactive: boolean): Promise<boolean> {
  const door = await ensureInitialized({ repositoryRoot, interactive, opensViewer: true })
  if (door !== 'ready' && door !== 'declined') process.exitCode = 1
  return door === 'ready'
}

async function openTerminalView(
  target: string | undefined, plain: boolean, window: ListWindow, changed?: true | string[],
): Promise<void> {
  const root = await resolveCommandRoot(process.cwd(), selectedInOption())
  if (changed !== undefined) {
    const commits = changed === true ? [] : changed
    if (target || commits.length > 2) throw new Error('Use groma view --changed with zero, one or two commits.')
    const { renderPlainChanges } = await import('./plain-world.ts')
    console.log(await renderPlainChanges(root, window, commits[0], commits[1]))
    return
  }
  if (!await continueWhenReady(root, target === undefined && !plain)) return
  if (target) {
    const { renderPlainRecord } = await import('./plain-world.ts')
    const result = await renderPlainRecord(root, target, plain, window)
    if (!result.ok) throw new Error(result.message)
    process.stdout.write(result.text)
  } else if (plain) {
    const { renderPlainWorld } = await import('./plain-world.ts')
    console.log(await renderPlainWorld(root, window))
  } else {
    const { startTerminalViewer } = await import('./view-host.ts')
    const viewer = await startTerminalViewer(root)
    await viewer.closed
  }
}

async function openTerminalFromWelcome(...command: string[]): Promise<void> {
  const entry = Bun.isStandaloneExecutable ? [] : [fileURLToPath(import.meta.url)]
  const child = Bun.spawn([process.execPath, ...entry, ...command], {
    cwd: process.cwd(),
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  })
  const exitCode = await child.exited
  if (exitCode !== 0) process.exitCode = exitCode
}

async function initializeProject(
  projectName: string | undefined,
  directory: string | undefined,
): Promise<void> {
  try {
    const outcome = await runInitCommand({
      repositoryRoot: process.cwd(),
      projectName,
      directory,
      interactive: interactiveTerminal(),
    }, {
      openWeb: () => openWeb({ scan: false, open: true }),
    })
    if (outcome === 'cancelled') process.exitCode = 1
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}

interface ExportCommandOptions {
  url?: string
  revision?: string[]
  from?: string[]
  /** Comma-separated tags, as typed. */
  includeFilter?: string
  excludeFilter?: string
}

function collectRepeatableOption(value: string, previous: string[] = []): string[] {
  return [...previous, value]
}

async function exportWeb(directory: string, options: ExportCommandOptions): Promise<void> {
  const root = await resolveCommandRoot(process.cwd(), selectedInOption())
  const { exportWebViewer } = await import('./viewers/web/export.ts')
  const filter: TagFocus = {
    focused: parseTags(options.includeFilter ?? ''),
    match: 'any',
    excluded: parseTags(options.excludeFilter ?? ''),
  }
  const filtered = filter.focused.length > 0 || filter.excluded.length > 0
  const exported = await exportWebViewer(root, directory, {
    url: options.url, revision: options.revision, from: options.from, ...(filtered ? { filter } : {}),
  })
  console.log(`groma export at ${path.resolve(directory)}`)
  await exported.close()
}

/** A stored architecture nobody has curated yet; false where Groma is not set up or cannot read it. */
async function awaitingCuration(root: string): Promise<boolean> {
  try {
    return awaitsCuration(buildArchitectureModel((await loadArchitecture(root)).documents))
  } catch {
    return false
  }
}

function reportStaleLinks(links: readonly StaleRelationship[]): void {
  if (links.length === 0) return
  console.log(`${links.length} unresolved ${links.length === 1 ? 'relationship' : 'relationships'}. Open Project review in the map or run groma lint.`)
  for (const { source, target } of links.slice(0, 5)) console.log(`  ${source} -> ${target}`)
}

async function reportScan(root: string, summary: ScanSummary, label?: string): Promise<SupergraphSliceElements> {
  const { documents } = await loadArchitecture(root)
  const model = buildArchitectureModel(documents)
  console.log(label === undefined ? 'ok' : `[${label}] ok`)
  console.log(formatScanReport(root, summary))
  reportStaleLinks(reviewRepositoryLinks(root, documents, model.elements).stale)
  if (awaitsCuration(model)) console.log(`${firstScanTitle}. ${firstScanHint}`)
  return { root, key: label ?? 'root', rawElements: model.elements }
}

async function scanOnce(): Promise<void> {
  const root = await resolveCommandRoot(process.cwd(), selectedInOption())
  const superTree = await superprojectTreeIfConfigured(root)
  if (superTree !== undefined) {
    const slices: SupergraphSliceElements[] = []
    if (superTree.hasBundle) slices.push(await reportScan(root, await scanRepository(root), 'root'))
    for (const project of superTree.architectureProjects) {
      slices.push(await reportScan(project.root, await scanRepository(project.root), project.key))
    }
    const links = await crossProjectDrift(root, slices)
    if (links.length) console.log('[superproject]')
    reportStaleLinks(links)
    return
  }
  await reportScan(root, await scanRepository(root))
  await startBackgroundScannerUpdates(root)
}

async function runScan(watchEnabled: boolean): Promise<void> {
  if (!watchEnabled) return scanOnce()
  const root = await resolveCommandRoot(process.cwd(), selectedInOption())
  const session = await watchScan(root, {
    onFold: async summary => {
      await reportScan(root, summary)
    },
    onError: error => {
      console.error(error instanceof Error ? error.message : String(error))
    },
  })
  stopOnSignal(() => session.close())
}

function unhandledWelcomeAction(action: never): never {
  throw new Error(`unhandled welcome action: ${action}`)
}

async function runWelcomeAction(action: WelcomeActionId): Promise<void> {
  switch (action) {
    case 'web': return openWeb({ scan: true, open: true })
    case 'scan': return scanOnce()
    case 'plugins': return openTerminalFromWelcome('scanner', 'settings')
    default: return unhandledWelcomeAction(action)
  }
}

async function runInteractiveWelcome(screen: WelcomeScreen = 'launcher'): Promise<void> {
  const root = await resolveCommandRoot(process.cwd(), selectedInOption())
  if (!await continueWhenReady(root, true)) return
  const lifecycle = setInterval(() => {}, 1000)
  try {
    let reopen = true
    while (reopen) {
      const session = await startWelcome(root, screen)
      try {
        if (session.selection !== undefined) await runWelcomeAction(session.selection)
      } finally { await session.close() }
      reopen = session.selection === 'plugins'
    }
  } finally {
    clearInterval(lifecycle)
  }
}

/**
 * Bare `groma` opens the launcher, so Commander hands the root any word that is not a command, such as `veiw` in
 * `groma veiw`. Fail on it with the error and hint Commander gives an unknown subcommand, chosen from the commands
 * `groma --help` lists.
 */
function rejectUnknownCommand(word: string): never {
  const listed = program.createHelp().visibleCommands(program).map(command => command.name())
  return program.error(`error: unknown command '${word}'${commanderSuggestion(word, listed)}`)
}

program
  .name('groma')
  .version(packageJson.version)
  .description("This repo's architecture in Git")
  .option('--plain', 'print as plain text')
  .option('--in <project>', 'target a mounted child repository by key or path')
  .hook('preAction', async (_, command) => {
    // First, so a mistyped command fails before anything runs or writes.
    if (command === program && program.args.length > 0) rejectUnknownCommand(program.args[0])
    if (command.name() === 'init' || (command.name() === 'view' && command.opts().changed !== undefined)) return
    const target = selectedInOption()
    // Leave selection errors to the command that normally reports them.
    const root = target
      ? await resolveCommandRoot(process.cwd(), target).catch(() => undefined)
      : findGromaRoot(process.cwd())
    if (root) await refreshAgentInstructions(root)
  })
  .addHelpText('after', '\nLink Backlog tasks to the map with groma agent-instructions backlog.')
  .action(async () => {
    if (program.opts().plain || !interactiveTerminal()) {
      const root = await resolveCommandRoot(process.cwd(), selectedInOption())
      if (!await continueWhenReady(root, false)) return
      console.log(await renderPlainWelcome(root))
      return
    }
    await runInteractiveWelcome()
  })

program
  .command('init')
  .description('Initialize this repository for Groma')
  .argument('[project-name]', 'project name')
  .option('--directory <directory>', 'groma or .groma')
  .action(async (projectName: string | undefined, options) => {
    await initializeProject(projectName, options.directory)
  })

program
  .command('web')
  .description('Scan this repo and open the browser map')
  .option('--port <number>', 'port to listen on', Number)
  .option('--host <address>', 'host name or address to listen on for this launch, instead of webHost in config.json')
  .option('--no-scan', 'start without running an initial scan')
  .option('--no-open', 'do not open the browser (only a start from an interactive terminal opens it)')
  .option(
    '--theme-file <path>',
    'load an extra *.theme.json file for this web session (repeatable)',
    (value: string, previous: string[]) => [...previous, value],
    [],
  )
  .action(async options => {
    await openWeb({
      port: options.port, host: options.host, scan: options.scan, open: options.open, themeFiles: options.themeFile,
    })
  })

program
  .command('export')
  .description('Export the browser map as a read-only static site')
  .argument('<directory>', 'output directory')
  .option('--url <url>', 'public URL of the exported directory, for social previews')
  .option('--revision <commit>', 'export this commit or <project>=<commit> tuple instead of the working tree', collectRepeatableOption)
  .option('--from <commit>', 'compare this starting commit or <project>=<commit> tuple with --revision', collectRepeatableOption)
  .option('--include-filter <tags>', 'export the elements these comma-separated tags light, including group members, flow step ends and their parents')
  .option('--exclude-filter <tags>', 'omit elements matching these comma-separated tags and groups or flows that carry them')
  .addOption(new Option('--watch').hideHelp())
  .on('option:watch', () => {
    console.log('Coming soon.')
    process.exit(0)
  })
  .action(async (directory: string, options: ExportCommandOptions) => {
    try {
      await exportWeb(directory, options)
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    }
  })

withListWindowOptions(program
  .command('find')
  .description('Find elements and flows whose stored text contains every word')
  .argument('<words...>', 'literal words, ignoring case')
  .option('--plain', 'print one line per match'))
  .action(async (words: string[], options) => {
    const window = parseListWindow(options, process.argv.slice(2))
    const root = await resolveCommandRoot(process.cwd(), selectedInOption())
    if (!await continueWhenReady(root, false)) return
    const { loadAnnotatedArchitecture } = await import('./core.ts')
    const { findRecords } = await import('./search.ts')
    const hits = findRecords(await loadAnnotatedArchitecture(root), words)
    printListPage(hits, window)
    if (hits.length === 0) {
      console.error('No stored text matches. The map may be incomplete. Search the source files too.')
      process.exitCode = 1
    }
  })

withListWindowOptions(program
  .command('view')
  .description('Open the terminal map or inspect saved architecture')
  .argument('[target]', 'element, group, flow or draft ID, or an exact source path for its owner and connections')
  .option('--changed [commits...]', 'compare HEAD or one commit to the working tree, or compare two commits in order')
  .option('--plain', 'show the map overview, parts and connections, or numbered flow steps (default outside interactive terminals)')
  .option('--markdown', 'print the complete Markdown record for an ID (default with an ID in an interactive terminal)'))
  .action(async (target: string | undefined, options) => {
    try {
      const forcePlain = Boolean(program.opts().plain || options.plain)
      if (options.markdown && options.changed) throw new Error('--markdown cannot be combined with --changed.')
      if (options.markdown && forcePlain) throw new Error('--markdown cannot be combined with --plain.')
      if (options.markdown && !target) throw new Error('--markdown requires a record ID.')
      const plain = forcePlain || (!options.markdown && !interactiveTerminal())
        || (target === undefined && listWindowRequested(options))
      await openTerminalView(target, plain, parseListWindow(options, process.argv.slice(2)), options.changed)
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    }
  })

program
  .command('scan')
  .description('Update the architecture and report unresolved file links')
  .addHelpText('after', 'Review missing or unowned files in Project review or run groma lint for repair commands.')
  .option('--watch', 'scan again when supported source changes')
  .action(async options => {
    try {
      await runScan(options.watch === true)
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    }
  })

registerScannerCommands(program)
registerPluginCommands(program)
registerProjectCommands(program)
registerLintCommand(program)
registerWriteCommands(program)

program
  .command('instructions')
  .description('Open or print a shipped human guide')
  .argument('[guide]', 'overview or authoring')
  .action(async (guide: string | undefined) => {
    const selected = humanInstructionGuide(guide)
    if (selected === undefined) {
      console.error(`unknown guide: ${guide}`)
      process.exitCode = 1
      return
    }
    if (guide !== undefined || program.opts().plain || !interactiveTerminal()) {
      console.log(selected.content)
      return
    }
    await runInteractiveWelcome('instructions')
  })

program
  .command('agent-instructions')
  .description('Print the agent guide index or a guide such as backlog')
  .argument('[guide]', agentGuideNames.join(', '))
  .action(async (guide: string | undefined) => {
    const selected = await readAgentGuide(guide)
    if (selected === undefined) {
      console.error(`unknown agent guide: ${guide}`)
      process.exitCode = 1
      return
    }
    if (guide === undefined) {
      try {
        const root = await resolveCommandRoot(process.cwd(), selectedInOption())
        if (await awaitingCuration(root)) console.log(`${firstScanAgentNote}\n`)
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
        return
      }
    }
    console.log(selected)
  })

// The root receives a mistyped command as a word and its preAction hook reports it. Commander copies this setting
// into commands created after it, so it is set only as parsing starts: subcommands keep rejecting extra words.
await program.allowExcessArguments().parseAsync()
