import path from 'node:path'
import type { WorkSource } from '@groma/work-source'

import type { RepositoryInitDependencies } from '../../../init-command.ts'
import type { MountedProject } from '../../../project-discovery.ts'
import { superprojectTreeIfConfigured } from '../../../supergraph.ts'
import { loadThemeFiles } from '../../../themes/configured.ts'
import type { WorkspaceScopeItem } from '../payload.ts'
import { createProjectSite, unopenedProjectSite, type ProjectSite } from '../project-site.ts'
import type { WorkspaceMount } from './mount.ts'

const PROJECTS_PATH = '/projects/'

function buildScopeItems(rootTitle: string, projects: readonly MountedProject[], activeKey: string): WorkspaceScopeItem[] {
  if (projects.length === 0) return []
  return [
    {
      key: '',
      title: `All projects (${rootTitle})`,
      href: '/',
      active: activeKey === '',
      found: true,
    },
    ...projects.map(project => ({
      key: project.key,
      title: project.title,
      ...(project.domainTitle === undefined ? {} : { domainTitle: project.domainTitle }),
      href: `${PROJECTS_PATH}${encodeURIComponent(project.key)}/`,
      active: project.key === activeKey,
      found: project.found,
    })),
  ]
}

export interface WebSiteRouter {
  fetch(request: Request): Promise<Response>
  open(): Promise<void>
  close(): Promise<void>
}

/** The opened map lives at `/` and its mounted projects at `/projects/<key>/`. */
export async function createWebSiteRouter(
  repositoryRoot: string,
  options: {
    workSource?: WorkSource
    scan?: boolean
    initDependencies?: Partial<RepositoryInitDependencies>
    themeFiles?: readonly string[]
  } = {},
): Promise<WebSiteRouter> {
  const root = path.resolve(repositoryRoot)
  const resolvedThemeFiles = options.themeFiles?.map(file => path.resolve(root, file))
  const sessionThemes = await loadThemeFiles(resolvedThemeFiles, root)
  const sites = new Map<string, Promise<ProjectSite>>()

  const readScopeItems = async (activeKey: string): Promise<readonly WorkspaceScopeItem[]> => {
    const tree = await superprojectTreeIfConfigured(root)
    return tree === undefined ? [] : buildScopeItems(tree.title, tree.allProjects, activeKey)
  }

  const rootSite = await createProjectSite(root, {
    ...options,
    themeFiles: resolvedThemeFiles,
    mount: { basePath: '', readScopeItems: () => readScopeItems('') },
  })

  function cachedSite(cacheKey: string, targetRoot: string, mount: WorkspaceMount): Promise<ProjectSite> {
    let existing = sites.get(cacheKey)
    if (existing === undefined) {
      existing = (async () => {
        try {
          const site = await createProjectSite(targetRoot, { scan: options.scan, mount, themeFiles: resolvedThemeFiles })
          await site.open()
          return site
        } catch (cause) {
          return unopenedProjectSite(targetRoot, cause, mount, sessionThemes)
        }
      })()
      sites.set(cacheKey, existing)
    }
    return existing
  }

  async function serveSubproject(request: Request, pathname: string, search: string): Promise<Response> {
    const tree = await superprojectTreeIfConfigured(root)
    if (tree === undefined) return new Response('Not found', { status: 404 })
    const [rawKey, ...inside] = pathname.slice(PROJECTS_PATH.length).split('/')
    const key = rawKey ? decodeURIComponent(rawKey) : ''
    const project = tree.allProjects.find(item => item.key === key)
    if (project === undefined) return new Response('Not found', { status: 404 })
    if (!project.found) return new Response(`Folder not found: ${project.root}`, { status: 404 })
    const basePath = `${PROJECTS_PATH}${encodeURIComponent(project.key)}`
    if (inside.length === 0) {
      return new Response(null, { status: 308, headers: { Location: `${basePath}/${search}` } })
    }
    const site = await cachedSite(project.key, project.root, {
      basePath,
      workspaceUrl: '/',
      readScopeItems: () => readScopeItems(project.key),
    })
    return site.fetch(request)
  }

  return {
    async fetch(request: Request): Promise<Response> {
      const { pathname, search } = new URL(request.url)
      if (pathname.startsWith(PROJECTS_PATH)) {
        return serveSubproject(request, pathname, search)
      }
      return rootSite.fetch(request)
    },
    open: () => rootSite.open(),
    async close() {
      await Promise.all([
        rootSite.close(),
        ...[...sites.values()].map(async pending => (await pending).close()),
      ])
    },
  }
}
