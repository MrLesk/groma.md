/**
 * Where a workspace server serves one of its projects. A project alone on its server has no mount.
 *
 * Two rules let one project site work in both places:
 * - A page reaches its project by relative addresses: `world.json`, never `/world.json`.
 * - A request handler matches `pathInProject(url, mount)`, never `url.pathname`.
 */
export interface WorkspaceMount {
  /** What every address of the project starts with, such as `/projects/shop`. */
  basePath: string
  /** The address of the multi-project view, which every page of the project links back to. */
  workspaceUrl: string
}

/** A request's path inside its project: `/world.json`, also when the server address is `/projects/shop/world.json`. */
export function pathInProject(url: URL, mount: WorkspaceMount | undefined): string {
  return mount === undefined ? url.pathname : url.pathname.slice(mount.basePath.length)
}
