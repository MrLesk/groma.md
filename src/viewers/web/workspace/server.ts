import { existsSync } from 'node:fs'
import path from 'node:path'

import { defaultWebHost, defaultWebPort } from '../../../config.ts'
import { loadProjectProfile } from '../../../project-profile.ts'
import type { Workspace, WorkspaceProject } from './file.ts'
import { createProjectSite, unopenedProjectSite, type ProjectSite } from '../project-site.ts'
import type { WebListening } from '../server.ts'
import { renderWorkspacePage, type ProjectRow } from './page.ts'

/** The address of the multi-project view. Every project's page links back to it. */
const WORKSPACE_URL = '/'

/** What the addresses of every project start with; a project's key follows. */
const PROJECTS_PATH = '/projects/'

function projectBasePath(key: string): string {
  return `${PROJECTS_PATH}${key}`
}

/** What the multi-project view shows of one project, read from its folder as it is now. */
async function readProjectRow(project: WorkspaceProject): Promise<ProjectRow> {
  // A folder that holds both groma/ and .groma/ cannot be read as a project. The list still names it by its folder.
  const profile = await loadProjectProfile(project.root).catch(() => undefined)
  return {
    title: profile?.title ?? path.basename(project.root),
    description: profile?.description,
    path: project.path,
    href: `${projectBasePath(project.key)}/`,
    found: existsSync(project.root),
  }
}

/**
 * The server of a workspace: the multi-project view at its root, and every listed project under `/projects/<key>/`.
 * A project's site is created by the first request for it, so a project nobody opens runs no scan, no watch and no
 * work source. The server listens on this computer only: a project's `webHost` applies to that project's own server.
 */
export async function startWorkspaceViewer(
  workspace: Workspace,
  options: { port?: number; scan?: boolean; onListening?: (listening: WebListening) => void } = {},
): Promise<{ url: string; close: () => Promise<void> }> {
  const projects = new Map(workspace.projects.map(project => [project.key, project]))
  /** The sites opened so far. A site is stored while it is still being created, so requests that arrive together share it. */
  const sites = new Map<string, Promise<ProjectSite>>()

  async function createSite(project: WorkspaceProject): Promise<ProjectSite> {
    const mount = { basePath: projectBasePath(project.key), workspaceUrl: WORKSPACE_URL }
    try {
      const site = await createProjectSite(project.root, { scan: options.scan, mount })
      // Not awaited: the site answers with its startup page until its map is ready.
      void site.open()
      return site
    } catch (cause) {
      // The other projects stay open, and this one's address still shows a page: the reason and the link back.
      return unopenedProjectSite(project.root, cause, mount)
    }
  }

  function siteOf(project: WorkspaceProject): Promise<ProjectSite> {
    let site = sites.get(project.key)
    if (site === undefined) {
      site = createSite(project)
      sites.set(project.key, site)
    }
    return site
  }

  async function workspacePage(): Promise<Response> {
    return new Response(renderWorkspacePage(await Promise.all(workspace.projects.map(readProjectRow))), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  }

  async function respond(request: Request): Promise<Response> {
    const { pathname, search } = new URL(request.url)
    if (pathname === WORKSPACE_URL) return workspacePage()
    if (!pathname.startsWith(PROJECTS_PATH)) return new Response('Not found', { status: 404 })
    // After `/projects/` comes the key, then a slash and the address inside the project.
    const [key, ...inside] = pathname.slice(PROJECTS_PATH.length).split('/')
    const project = projects.get(key!)
    if (project === undefined) return new Response('Not found', { status: 404 })
    if (!existsSync(project.root)) return new Response(`Folder not found: ${project.root}`, { status: 404 })
    // A project's page uses relative addresses, which reach the project only from below its trailing slash.
    if (inside.length === 0) return new Response(null, { status: 308, headers: { Location: `${projectBasePath(project.key)}/${search}` } })
    return (await siteOf(project)).fetch(request)
  }

  const server = Bun.serve({
    hostname: defaultWebHost,
    port: options.port ?? defaultWebPort,
    // A map's live event stream must stay open between changes.
    idleTimeout: 0,
    fetch: respond,
  })
  const url = server.url.origin
  options.onListening?.({ url })

  return {
    url,
    async close() {
      await server.stop(true)
      await Promise.all([...sites.values()].map(async site => (await site).close()))
    },
  }
}
