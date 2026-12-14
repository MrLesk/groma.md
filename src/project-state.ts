import { readFileSync } from 'node:fs'
import { GromaFileSystem, type GromaDirectory } from './groma-filesystem.ts'

export function hasArchitectureBundle(filesystem: GromaFileSystem | undefined): boolean {
  return filesystem?.exists('index.md') === true && filesystem.exists('project.md')
}

function hasConfiguredProjects(filesystem: GromaFileSystem | undefined): boolean {
  if (filesystem === undefined || !filesystem.exists('config.json')) return false
  try {
    const parsed = JSON.parse(readFileSync(filesystem.absolute('config.json'), 'utf8')) as { projects?: unknown } | null
    return Array.isArray(parsed?.projects) && parsed.projects.some(entry => typeof entry === 'string' && entry.trim() !== '')
  } catch {
    return false
  }
}

/** A storage folder is initialized when it holds a project bundle or lists child projects in config.json. */
export function gromaInitialization(repositoryRoot: string): { directory?: GromaDirectory; initialized: boolean } {
  const filesystem = GromaFileSystem.find(repositoryRoot)
  return {
    directory: filesystem?.directory,
    initialized: hasArchitectureBundle(filesystem) || hasConfiguredProjects(filesystem),
  }
}
