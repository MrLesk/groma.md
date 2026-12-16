import { localTaskId } from '../../supergraph-id.ts'
import type { WorkItem } from '../../types.ts'
import type { Camera } from './iso/camera/camera.ts'
import type { createCameraSession } from './iso/camera/session.ts'
import { backlogOwnsSearch } from './url.ts'

/**
 * A page that shows the map in an iframe, such as a slide deck or a documentation site, can open
 * another view without reloading it. It posts `{ gromaView: '?component=<id>&tab=how' }` to the
 * iframe, using the same query string the map writes into its own URL. The map posts
 * `{ gromaReady: true }` to that page once it can take views.
 *
 * Only the parent window is heard, and only when there is one: a map opened directly has no parent
 * and ignores every message.
 */
export function listenForEmbeddedViews(page: Window, openView: (search: string) => void): void {
  if (page.parent === page) return
  page.addEventListener('message', event => {
    if (event.source !== page.parent) return
    const view = (event.data as { gromaView?: unknown } | null)?.gromaView
    if (typeof view === 'string') openView(view)
  })
  page.parent.postMessage({ gromaReady: true }, '*')
}

export interface EmbeddedHostBridge {
  openTask(taskId: string | undefined, items: readonly WorkItem[]): boolean
}

type MapCamera = Pick<ReturnType<typeof createCameraSession>, 'current' | 'track' | 'touched'>

const reloadKey = 'groma.backlogCamera'

function isBacklogMap(page: Window): boolean {
  return page.parent !== page && new URLSearchParams(page.location.search).get('embed') === 'backlog'
}

/**
 * The request that asks Backlog to open its search, when the map's address says Backlog handles it (backlogOwnsSearch,
 * the rule the page builder's Help text follows too). Otherwise there is none, and Cmd/Ctrl+K opens the map's search.
 */
export function backlogSearchRequest(page: Window): (() => void) | undefined {
  // No parent check, unlike isBacklogMap: the page builder cannot see a parent, so Help and the keys share this rule.
  // In a page opened directly, parent is the page itself, and the message reaches no other page.
  if (!backlogOwnsSearch(page.location)) return undefined
  return () => page.parent.postMessage({ gromaOpenSearch: true }, page.location.origin)
}

/** A search changes the map URL inside the iframe, while the Backlog page keeps its address. */
export function readBacklogReload(page: Window) {
  if (!isBacklogMap(page) || !page.frameElement) return
  const { parent, sessionStorage } = page
  const previous = sessionStorage.getItem(reloadKey)
  if (!previous) return
  sessionStorage.removeItem(reloadKey)
  const navigation = parent.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  if (navigation?.type !== 'reload') return
  const saved = new URLSearchParams(previous)
  if (saved.get('address') !== parent.location.href || saved.get('map') !== page.location.pathname) return
  return {
    url: { pathname: page.location.pathname, search: saved.get('search') ?? page.location.search },
    camera: { x: Number(saved.get('x')), y: Number(saved.get('y')), k: Number(saved.get('k')) },
  }
}

/** Save once when Backlog leaves the page. A different map in the same page still opens at its own focus. */
function saveOnBacklogExit(page: Window, camera: MapCamera): void {
  if (!page.frameElement) return
  const { parent, sessionStorage } = page
  const save = () => {
    const { x, y, k } = camera.current
    const view = new URLSearchParams({
      address: parent.location.href, map: page.location.pathname, search: page.location.search,
      x: String(x), y: String(y), k: String(k),
    })
    sessionStorage.setItem(reloadKey, view.toString())
  }
  parent.addEventListener('pagehide', save)
  page.addEventListener('pagehide', () => parent.removeEventListener('pagehide', save))
}

/** Connects an embedded `?embed=backlog` map to Backlog for task details, theme sync and camera restoration. */
export function bindEmbeddedHost(
  page: Window,
  options: {
    camera: MapCamera
    savedCamera?: Camera
    openView: (search: string) => void
    clearTask: () => void
    setTheme?: (mode: string) => void
  },
): EmbeddedHostBridge {
  listenForEmbeddedViews(page, options.openView)
  if (!isBacklogMap(page)) return { openTask: () => false }
  if (options.savedCamera) {
    options.camera.track(options.savedCamera)
    options.camera.touched = true
  }
  saveOnBacklogExit(page, options.camera)

  page.addEventListener('message', event => {
    if (event.source !== page.parent || event.origin !== page.location.origin) return
    const data = event.data as { gromaTheme?: unknown; gromaClearTask?: unknown } | null
    if (typeof data?.gromaTheme === 'string') {
      options.setTheme?.(data.gromaTheme)
      for (const anchor of page.document.querySelectorAll<HTMLAnchorElement>('.header-home[href]')) {
        const nextUrl = new URL(anchor.getAttribute('href')!, page.location.href)
        nextUrl.searchParams.set('theme', data.gromaTheme)
        anchor.setAttribute('href', `${nextUrl.pathname}${nextUrl.search}`)
      }
    }
    if (data?.gromaClearTask === true) options.clearTask()
  })

  return {
    openTask(taskId, items) {
      if (taskId === undefined) {
        page.parent.postMessage({ gromaCloseTask: true }, page.location.origin)
        return true
      }
      const projectKey = items.find(item => item.id === taskId)?.projectKey
      page.parent.postMessage({
        gromaOpenTask: {
          taskId: localTaskId(taskId, projectKey),
          ...(projectKey === undefined ? {} : { projectKey }),
        },
      }, page.location.origin)
      return true
    },
  }
}
