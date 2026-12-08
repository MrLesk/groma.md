import path from 'node:path'
import type { WorkSource } from '@groma/work-source'

import { loadAnnotatedArchitecture } from '../../../core.ts'
import type { RepositoryInitDependencies } from '../../../init-command.ts'
import { directoryIdentity, type MountedProject } from '../../../project-discovery.ts'
import { loadEffectiveProjectProfile } from '../../../project-profile.ts'
import { parseExternalProjectTarget, splitSupergraphId, superprojectTreeIfConfigured } from '../../../supergraph.ts'
import { loadThemeFiles } from '../../../themes/configured.ts'
import type { WorkspaceScopeItem } from '../payload.ts'
import { createProjectSite, unopenedProjectSite, type ProjectSite } from '../project-site.ts'
import type { WorkspaceMount } from './mount.ts'

const PROJECTS_PATH = '/projects/'
const LINKED_SEGMENT = 'linked'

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

async function resolveDeclaredExternalRoot(originRoot: string, externalId: string): Promise<{ targetRoot: string; originTitle: string } | undefined> {
  const originProfile = await loadEffectiveProjectProfile(originRoot)
  const originTitle = originProfile?.title ?? path.basename(originRoot)
  const superTree = await superprojectTreeIfConfigured(originRoot)
  if (superTree !== undefined) {
    const { projectKey, localId } = splitSupergraphId(externalId)
    const slice = projectKey === undefined || projectKey === 'root'
      ? (superTree.hasBundle ? { root: originRoot } : undefined)
      : superTree.architectureProjects.find(project => project.key === projectKey)
    if (slice === undefined) return undefined
    const resolved = await resolveDeclaredExternalRoot(slice.root, localId)
    return resolved === undefined ? undefined : { targetRoot: resolved.targetRoot, originTitle }
  }
  const world = await loadAnnotatedArchitecture(originRoot).catch(() => undefined)
  const element = world?.elements.find(item => item.external && item.id === externalId && item.project !== undefined)
  if (element?.project === undefined) return undefined
  const { folderPath } = parseExternalProjectTarget(element.project)
  const dirInfo = await directoryIdentity(path.resolve(originRoot, folderPath))
  if (dirInfo === undefined) return undefined
  return { targetRoot: dirInfo.canonicalRoot, originTitle }
}

export interface WebSiteRouter {
  fetch(request: Request): Promise<Response>
  open(): Promise<void>
  close(): Promise<void>
}

/**
 * Serves a project or recursive superproject at `/`, any mounted subproject under `/projects/<key>/`, and any
 * declared external Groma project under `/linked/<external-id>/` (or `/projects/<key>/linked/<external-id>/`).
 */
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

  async function serveLinked(
    request: Request,
    originRoot: string,
    backUrl: string,
    prefix: string,
    segments: readonly string[],
    search: string,
  ): Promise<Response> {
    const [rawId, ...inside] = segments
    if (!rawId) return new Response('Not found', { status: 404 })
    const externalId = decodeURIComponent(rawId)
    const basePath = `${prefix}/${LINKED_SEGMENT}/${encodeURIComponent(externalId)}`
    if (inside.length === 0) {
      return new Response(null, { status: 308, headers: { Location: `${basePath}/${search}` } })
    }
    const target = await resolveDeclaredExternalRoot(originRoot, externalId)
    if (target === undefined) return new Response('Linked project not found', { status: 404 })
    const site = await cachedSite(`linked:${target.targetRoot}:${backUrl}`, target.targetRoot, {
      basePath,
      workspaceUrl: backUrl,
      workspaceLabel: target.originTitle,
    })
    return site.fetch(request)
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
    if (inside[0] === LINKED_SEGMENT) {
      return serveLinked(request, project.root, `${basePath}/`, basePath, inside.slice(1), search)
    }
    const site = await cachedSite(`project:${project.key}`, project.root, {
      basePath,
      workspaceUrl: '/',
      readScopeItems: () => readScopeItems(project.key),
    })
    return site.fetch(request)
  }

  return {
    async fetch(request: Request): Promise<Response> {
      const { pathname, search } = new URL(request.url)
      if (pathname.startsWith(`/${LINKED_SEGMENT}/`)) {
        return serveLinked(request, root, '/', '', pathname.slice(LINKED_SEGMENT.length + 2).split('/'), search)
      }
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
