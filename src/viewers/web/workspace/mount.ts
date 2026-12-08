import type { WorkspaceScopeItem } from '../payload.ts'

/**
 * Where a workspace or superproject server serves one of its projects. A root project alone has `basePath: ''`.
 *
 * Two rules let one project site work in both places:
 * - A page reaches its project by relative addresses: `world.json`, never `/world.json`.
 * - A request handler matches `pathInProject(url, mount)`, never `url.pathname`.
 */
export interface WorkspaceMount {
  /** What every address of the project starts with, such as `/projects/shop`, or `''` at root. */
  basePath: string
  /** Optional parent address the header links back to. */
  workspaceUrl?: string
  /** Label shown on the parent back link, defaulting to `Projects`. */
  workspaceLabel?: string
  /** Returns the current recursive project switcher entries when serving a multi-project tree. */
  readScopeItems?: () => Promise<readonly WorkspaceScopeItem[]>
}

/** A request's path inside its project: `/world.json`, also when the server address is `/projects/shop/world.json`. */
export function pathInProject(url: URL, mount: WorkspaceMount | undefined): string {
  return mount === undefined || mount.basePath === '' ? url.pathname : url.pathname.slice(mount.basePath.length)
}
