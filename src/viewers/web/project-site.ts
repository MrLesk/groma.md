import path from 'node:path'
import type { WorkSource } from '@groma/work-source'

import {
  backlogOffer,
  initializeRepository,
  setUpBacklog,
  type RepositoryInitDependencies,
} from '../../init-command.ts'
import { gromaInitialization } from '../../project-state.ts'
import { pluginPresence, restoreMissingPlugins } from '../../plugins/management.ts'
import { loadProjectProfile } from '../../project-profile.ts'
import { discoverScanners, type ScannerDiscovery } from '../../scanner/modules/discovery.ts'
import { installSelectedScanners } from '../../scanner/modules/setup.ts'
import { loadThemeFiles } from '../../themes/configured.ts'
import type { ThemeDefinition } from '../../themes/definition.ts'
import { createWebMapSession } from './map-session.ts'
import { renderSetupPage } from './startup/page.ts'
import { createStartupProgress } from './startup/progress.ts'
import { restoreRows, type RestoreRow } from './startup/restore.ts'
import { pathInProject, type WorkspaceMount } from './workspace/mount.ts'

type MapSession = Awaited<ReturnType<typeof createWebMapSession>>

export interface ProjectSiteOptions {
  workSource?: WorkSource
  scan?: boolean
  initDependencies?: Partial<RepositoryInitDependencies>
  /** Present when a workspace server serves this project beside others. */
  mount?: WorkspaceMount
  /** Ephemeral theme JSON files loaded for this groma web session without writing config.json. */
  themeFiles?: readonly string[]
}

/** Everything one project answers on a web server: its setup, then its map. */
export interface ProjectSite {
  fetch(request: Request): Promise<Response>
  /**
   * Opens the map of an initialized project, or prepares the question about plugins this computer lacks. Call it once,
   * after the server listens: a server that cannot take its port must not leave a scan running.
   */
  open(): Promise<void>
  close(): Promise<void>
}

/** What a page says about a failure: its message. */
function reasonOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

/** A setup page is never stored by the browser: the next request may find the next step. */
function setupPageResponse(page: string, status: number): Response {
  return new Response(page, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/**
 * One site owns a project's setup and its ready map; the map starts only after initialization. When a plugin
 * config.json lists is missing on this computer, the site first asks whether to restore it, or opens the map
 * read-only. The site answers requests from its creation, so its server can listen before the map is ready.
 */
export async function createProjectSite(repositoryRoot: string, options: ProjectSiteOptions = {}): Promise<ProjectSite> {
  const sessionThemes = await loadThemeFiles(options.themeFiles, repositoryRoot)
  const initial = gromaInitialization(repositoryRoot)
  const progress = createStartupProgress()
  let projectName = (await loadProjectProfile(repositoryRoot))?.title ?? path.basename(repositoryRoot)
  let proposal: ScannerDiscovery | undefined
  let tasks: { installed: boolean } | undefined
  let restore: RestoreRow[] | undefined
  let map: MapSession | undefined
  let error: string | undefined
  let preparing = Promise.resolve()
  let submission: Promise<Response> | undefined

  /** Browser windows share the pending setup step and its one initial map session. */
  function prepare(action: () => Promise<Response>): Promise<Response> {
    if (submission === undefined) {
      submission = action()
      preparing = submission.then(() => {}).finally(() => { submission = undefined })
    }
    return submission.then(response => response.clone())
  }

  /** Creates the map session, or records why it could not be created. Its caller keeps `preparing` on the work this is part of. */
  async function openMap(scan: boolean, readOnly = false): Promise<void> {
    error = undefined
    try {
      map = await createWebMapSession(repositoryRoot, {
        workSource: options.workSource, mount: options.mount, scan, readOnly, themeFiles: options.themeFiles,
        onProgress: update => {
          if (map !== undefined) return
          progress.report(update)
          // Flush startup events before synchronous map layout blocks this server.
          if (update.phase === 'preparing-map') return new Promise<void>(resolve => setTimeout(resolve, 0))
        },
      })
    } catch (cause) {
      failed(cause)
    }
  }

  function failed(cause: unknown): void {
    error = reasonOf(cause)
    progress.clear()
  }

  function setupResponse(status = error === undefined ? 200 : 500): Response {
    return setupPageResponse(renderSetupPage({
      projectName,
      firstRun: !initial.initialized,
      progress: progress.current,
      ...gromaInitialization(repositoryRoot),
      error,
      proposal,
      tasks,
      restore,
      workspaceUrl: options.mount?.workspaceUrl,
      themes: sessionThemes,
    }), status)
  }

  /** Sends the browser back to the project's page, which shows the next step while preserving embed/theme query parameters. */
  const home = (request: Request): Response =>
    new Response(null, { status: 303, headers: { Location: `${options.mount?.basePath ?? ''}/${new URL(request.url).search}` } })

  async function initialize(request: Request): Promise<Response> {
    try {
      const input = await request.formData()
      projectName = String(input.get('projectName') ?? '')
      progress.report({ phase: 'creating-project' })
      await initializeRepository(repositoryRoot, {
        projectName,
        directory: String(input.get('directory') ?? ''),
      }, options.initDependencies)
      progress.report({ phase: 'finding-scanners' })
      await readProposal()
      error = undefined
      progress.clear()
      return home(request)
    } catch (cause) {
      failed(cause)
      return setupResponse(400)
    }
  }

  /** What the plugin step offers: the detected scanners, and Backlog.md while config.json lists no work source. */
  async function readProposal(): Promise<void> {
    proposal = await discoverScanners(repositoryRoot)
    tasks = await backlogOffer(repositoryRoot, options.initDependencies)
  }

  /** Installs the chosen scanners, then sets up Backlog.md when it was chosen. */
  async function installChosen(input: FormData, scanners: ScannerDiscovery): Promise<void> {
    const selected = input.getAll('scanner').map(String)
    progress.report({ phase: selected.length ? 'installing-scanners' : 'finding-scanners' })
    await installSelectedScanners(repositoryRoot, scanners, selected)
    if (!input.getAll('workSource').includes('backlog')) return
    progress.report({ phase: 'setting-up-backlog' })
    await setUpBacklog(repositoryRoot, projectName, options.initDependencies)
  }

  async function selectPlugins(request: Request): Promise<Response> {
    if (proposal === undefined) return new Response('No plugin proposal to review.', { status: 400 })
    try {
      try {
        await installChosen(await request.formData(), proposal)
      } finally {
        progress.report({ phase: 'finding-scanners' })
        await readProposal()
      }
      await openMap(true)
      if (error !== undefined) return setupResponse(400)
      proposal = undefined
      return home(request)
    } catch (cause) {
      failed(cause)
      return setupResponse(400)
    }
  }

  const opened = (request: Request): Response => error === undefined ? home(request) : setupResponse(400)

  /**
   * Restores the missing plugins, reporting each row's state. When all are restored the map opens as usual; otherwise
   * the restore view returns with the plugins still missing and why.
   */
  async function restorePlugins(request: Request): Promise<Response> {
    if (restore === undefined) return new Response('No plugins to restore.', { status: 400 })
    let rows: RestoreRow[] = restore.map(row => ({ ...row, state: 'missing', message: '' }))
    await restoreMissingPlugins(repositoryRoot, (id, state, message) => {
      rows = rows.map(row => row.id === id ? { ...row, state, message } : row)
      progress.report({ phase: 'restoring-plugins', plugins: rows })
    })
    progress.clear()
    const unrestored = rows.filter(row => row.state === 'failed')
    if (unrestored.length) {
      restore = unrestored
      return home(request)
    }
    restore = undefined
    await openMap(options.scan === true)
    return opened(request)
  }

  async function proceedWithoutPlugins(request: Request): Promise<Response> {
    restore = undefined
    await openMap(false, true)
    return opened(request)
  }

  /** The setup forms; each runs once however many browser windows submit it. */
  const setupActions: Record<string, (request: Request) => Promise<Response>> = {
    'POST /initialize': initialize,
    'POST /plugins': selectPlugins,
    'POST /restore': restorePlugins,
    'POST /proceed': proceedWithoutPlugins,
  }

  return {
    async fetch(request) {
      const route = `${request.method} ${pathInProject(new URL(request.url), options.mount)}`
      if (route === 'GET /startup-events') return progress.response()
      if (route === 'GET /ready') {
        await preparing
        return new Response(null, { status: error === undefined ? 204 : 500 })
      }
      if (map !== undefined) return map.fetch(request)
      const action = setupActions[route]
      return action === undefined ? setupResponse() : prepare(() => action(request))
    },
    open() {
      if (!initial.initialized) return preparing
      // The plugin check and the map are one piece of work, so a browser that waits for this site waits for both.
      preparing = (async () => {
        const missing = (await pluginPresence(repositoryRoot)).filter(plugin => !plugin.present)
        if (missing.length) restore = restoreRows(missing)
        else await openMap(options.scan === true)
      })().catch(failed)
      return preparing
    },
    async close() {
      progress.close()
      // A map still being prepared would otherwise finish after this close and leave its watchers running.
      await preparing
      await map?.close()
    },
  }
}

/**
 * The site of a folder that cannot be opened as a project at all, such as one that holds both groma/ and .groma/.
 * A project alone on its server stops `groma web` with the reason. A workspace server keeps serving its other
 * projects, so this folder gets a site that answers every address with the reason and the link back.
 */
export function unopenedProjectSite(
  repositoryRoot: string,
  cause: unknown,
  mount: WorkspaceMount,
  themes?: readonly ThemeDefinition[],
): ProjectSite {
  const page = renderSetupPage({
    projectName: path.basename(repositoryRoot),
    // Nothing can be set up until the folder is fixed, so the page shows the reason and not the setup form.
    initialized: true,
    firstRun: false,
    error: reasonOf(cause),
    workspaceUrl: mount.workspaceUrl,
    themes,
  })
  return {
    fetch: async () => setupPageResponse(page, 500),
    open: async () => {},
    close: async () => {},
  }
}
