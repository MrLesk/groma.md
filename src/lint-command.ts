import type { Command } from 'commander'
import { architectureFindingItems, detectDuplicatedLogic } from './architecture-findings.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { collectRepositoryDriftItems, collectSuperprojectDriftItems } from './lint-drift.ts'
import { sourceIndex } from './source-index.ts'
import { parseListWindow, printListPage, withListWindowOptions, type ListWindow } from './list-window.ts'
import { resolveCommandRoot } from './project-cli.ts'
import { loadScannerRegistry } from './scanner/registry.ts'
import { superprojectTreeIfConfigured } from './supergraph.ts'

/** Inspect saved Markdown drift and current scanner evidence without folding it into saved architecture. */
async function lintArchitecture(repositoryRoot: string, window: ListWindow): Promise<number> {
  const { driftItems, owners, registry } = await GromaFileSystem.open(repositoryRoot).withRead(async () => {
    const records = await loadArchitecture(repositoryRoot)
    const model = buildArchitectureModel(records.documents)
    const driftItems = collectRepositoryDriftItems(repositoryRoot, records.documents, model.elements)
    return { driftItems, owners: sourceIndex(model.elements).byFile, registry: await loadScannerRegistry(repositoryRoot) }
  })
  const { observations, failures } = await registry.collectObservations(repositoryRoot)
  const findings = detectDuplicatedLogic(observations, owners)
  const items = [...driftItems, ...architectureFindingItems(findings)]
  printListPage(items, window)
  for (const failure of failures) console.error(failure.message)
  if (!window.count && items.length === 0 && failures.length === 0) {
    console.log('No architecture drift or duplicate findings in available scanner evidence.')
  }
  return items.length > 0 || failures.length > 0 ? 1 : 0
}

export function registerLintCommand(program: Command): void {
  withListWindowOptions(program.command('lint')
    .description('Report architecture drift and possible duplicate logic'))
    .action(async options => {
      try {
        const root = await resolveCommandRoot(process.cwd(), program.opts().in)
        const window = parseListWindow(options, process.argv.slice(2))
        const superTree = await superprojectTreeIfConfigured(root)
        if (superTree === undefined) {
          process.exitCode = await lintArchitecture(root, window)
          return
        }
        let exitCode = 0
        const superDrift = await collectSuperprojectDriftItems(superTree)
        if (superDrift.length > 0) {
          console.log('[superproject]')
          printListPage(superDrift, window)
          exitCode = 1
        }
        for (const project of superTree.architectureProjects) {
          console.log(`[${project.key}]`)
          if (await lintArchitecture(project.root, window) !== 0) exitCode = 1
        }
        process.exitCode = exitCode
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })
}
