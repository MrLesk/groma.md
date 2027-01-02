import path from 'node:path'
import type { Command } from 'commander'

import { writes } from './authoring.ts'
import {
  addConfiguredProjects,
  findGromaRoot,
  removeConfiguredProject,
  resolveProjectTree,
  selectMountedProject,
  type MountedProject,
} from './project-discovery.ts'
import { superprojectTreeIfConfigured } from './supergraph.ts'
import { hasDraftPage } from './drafts/store.ts'
import { hasSuperprojectFlow } from './supergraph-flows.ts'

/** Resolves the active Groma repository root from CWD (respecting `.git` boundaries) and optional `--in <project>`. */
export async function resolveCommandRoot(cwd = process.cwd(), inProject?: string): Promise<string> {
  const discovered = findGromaRoot(cwd) ?? path.resolve(cwd)
  if (inProject === undefined || inProject.trim() === '') return discovered
  const tree = await resolveProjectTree(discovered)
  const selected = selectMountedProject(tree, inProject)
  if (!selected.found) throw new Error(selected.error ?? `Folder not found: ${selected.relativePath}`)
  if (selected.error !== undefined) throw new Error(selected.error)
  return selected.root
}

/** Ensures CLI writes from a hub-only superproject fail closed unless `--in <project>` names a target repository or the write targets superproject relationships, flows or drafts. */
export async function resolveWriteCommandRoot(
  cwd = process.cwd(),
  inProject?: string,
  options: { allowsSuperprojectHub?: boolean; targetId?: string } = {},
): Promise<string> {
  const target = await resolveCommandRoot(cwd, inProject)
  if (inProject !== undefined && inProject.trim() !== '') return target
  if (options.allowsSuperprojectHub) return target
  const { targetId } = options
  if (targetId !== undefined && (hasSuperprojectFlow(target, targetId) || hasDraftPage(target, targetId))) return target
  const superTree = await superprojectTreeIfConfigured(target)
  if (superTree !== undefined && !superTree.hasBundle) {
    const keys = superTree.allProjects.map(project => project.key).join(', ')
    throw new Error(`This superproject mounts multiple repositories (${keys}). Pass --in <project> to select where to write.`)
  }
  return target
}

function formatProjectNode(node: MountedProject, indent = ''): string[] {
  const status = node.error !== undefined ? `  [${node.error}]` : ''
  const head = `${indent}${node.key}  ${node.title}  (${node.relativePath})${status}`
  return [head, ...node.children.flatMap(child => formatProjectNode(child, `${indent}  `))]
}

export function registerProjectCommands(program: Command): void {
  const project = program
    .command('project')
    .description('Manage mounted projects and system mappings')

  async function setMapping(externalId: string, targetId: string | null) {
    try {
      const root = await resolveCommandRoot(process.cwd(), program.opts().in)
      await writes.setSystemMapping(root, { externalId, targetId })
      console.log('ok')
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    }
  }

  project
    .command('map')
    .description('Show all external systems with this local ID as one system on this combined map')
    .argument('<external-id>', 'local ID used by the projects')
    .argument('<system-id>', 'system on this map, such as stripe or payments::service')
    .action(setMapping)

  project
    .command('unmap')
    .description('Show each project’s own external system again')
    .argument('<external-id>', 'local ID to stop mapping')
    .action((externalId: string) => setMapping(externalId, null))

  project
    .command('list')
    .description('List mounted child repositories recursively')
    .option('--json', 'print JSON output')
    .action(async options => {
      try {
        const root = await resolveCommandRoot(process.cwd(), program.opts().in)
        const tree = await resolveProjectTree(root)
        if (options.json) {
          console.log(JSON.stringify({
            root: tree.root,
            title: tree.title,
            projects: tree.allProjects.map(item => ({
              key: item.key,
              treePath: item.treePath,
              title: item.title,
              path: item.relativePath,
              root: item.root,
              found: item.found,
              ...(item.domainTitle === undefined ? {} : { domainTitle: item.domainTitle }),
              ...(item.error === undefined ? {} : { error: item.error }),
            })),
          }, null, 2))
          return
        }
        if (tree.children.length === 0) {
          console.log('No child projects configured.')
          return
        }
        console.log(tree.children.flatMap(child => formatProjectNode(child)).join('\n'))
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })

  project
    .command('add')
    .description('Add one or more relative repository paths to config.json')
    .argument('<paths...>', 'relative folder paths to child Groma projects')
    .action(async (paths: string[]) => {
      try {
        const cwd = path.resolve(process.cwd())
        const allRelativeToCwd = paths.every(item => {
          try { return path.resolve(cwd, item) !== cwd } catch { return false }
        })
        const root = allRelativeToCwd ? cwd : (findGromaRoot(cwd) ?? cwd)
        const updated = await addConfiguredProjects(root, paths)
        console.log('ok')
        for (const entry of updated) console.log(entry)
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })

  project
    .command('remove')
    .description('Remove a child repository path or key from config.json')
    .argument('<target>', 'relative path or project key')
    .action(async (target: string) => {
      try {
        const root = await resolveCommandRoot(process.cwd())
        await removeConfiguredProject(root, target)
        console.log('ok')
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })
}
