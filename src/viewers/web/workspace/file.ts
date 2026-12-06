import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

/** The file that makes a folder a workspace: the list of projects one `groma web` serves from that folder. */
export const WORKSPACE_FILE = 'groma-workspace.json'

/** One project a workspace lists. Its map, configuration and Git history stay in its own folder. */
export interface WorkspaceProject {
  /** Names the project in every address of the workspace server. */
  key: string
  /** The project's folder as the file writes it. */
  path: string
  /** The same folder as an absolute path, the repository root every Groma function takes. */
  root: string
}

export interface Workspace {
  /** The projects in the order the file lists them. */
  projects: WorkspaceProject[]
}

/**
 * A key is part of an address, so it uses only characters an address carries unchanged. It starts with a letter
 * because a JSON object lists keys that read as numbers first, which would change the order of the projects.
 */
const projectKey = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

const example = '{ "projects": { "shop": "./shop" } }'

function workspaceProject(file: string, key: string, value: unknown): WorkspaceProject {
  if (!projectKey.test(key)) {
    throw new Error(`${file} project key ${JSON.stringify(key)} must be lowercase kebab-case and start with a letter, such as shop-api`)
  }
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${file} projects.${key} must be the path of the project's folder`)
  }
  return { key, path: value, root: path.resolve(path.dirname(file), value) }
}

/** Two servers for one folder would scan and write the same map, so a folder is listed once. */
function requireDistinctFolders(file: string, projects: readonly WorkspaceProject[]): void {
  const keyByFolder = new Map<string, string>()
  for (const project of projects) {
    const earlier = keyByFolder.get(project.root)
    if (earlier !== undefined) {
      throw new Error(`${file} lists the folder ${project.path} as both ${earlier} and ${project.key}; list a folder once`)
    }
    keyByFolder.set(project.root, project.key)
  }
}

function parseWorkspace(source: string, file: string): Workspace {
  let value: unknown
  try {
    value = JSON.parse(source)
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  const listed = (value as { projects?: unknown } | null)?.projects
  if (listed === null || typeof listed !== 'object' || Array.isArray(listed) || Object.keys(listed).length === 0) {
    throw new Error(`${file} must name at least one project, such as ${example}`)
  }
  const projects = Object.entries(listed).map(([key, folder]) => workspaceProject(file, key, folder))
  requireDistinctFolders(file, projects)
  return { projects }
}

/**
 * The workspace of this exact folder, or undefined when the folder holds no workspace file. Parent folders are
 * never searched: a project opens the same way wherever its folder stands.
 */
export async function readWorkspace(folder: string): Promise<Workspace | undefined> {
  const file = path.join(folder, WORKSPACE_FILE)
  if (!existsSync(file)) return undefined
  return parseWorkspace(await readFile(file, 'utf8'), file)
}
