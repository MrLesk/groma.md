import { splitSupergraphId } from '../../supergraph-id.ts'
import type { ArchitectureGraph, WorkItem } from '../../types.ts'
import { touchedElements } from '../../work/pins.ts'
import { bindPopover } from './atoms/popover.ts'
import type { createCameraSession } from './iso/camera/session.ts'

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
  restoredCamera: boolean
  openTask(taskId: string | undefined, world: Pick<ArchitectureGraph, 'elements'>, items: readonly WorkItem[]): boolean
}

type MapCamera = Pick<ReturnType<typeof createCameraSession>, 'current' | 'track' | 'touched'>

/** Save once when Backlog leaves the page. A different map in the same page still opens at its own focus. */
function bindBacklogCamera(page: Window, camera: MapCamera): boolean {
  if (!page.frameElement) return false
  const { parent, sessionStorage } = page
  const key = 'groma.backlogCamera'

  const save = () => {
    const { x, y, k } = camera.current
    const view = new URLSearchParams({
      address: parent.location.href, map: page.location.pathname,
      x: String(x), y: String(y), k: String(k),
    })
    sessionStorage.setItem(key, view.toString())
  }
  parent.addEventListener('pagehide', save)
  page.addEventListener('pagehide', () => parent.removeEventListener('pagehide', save))

  const previous = sessionStorage.getItem(key)
  if (!previous) return false
  sessionStorage.removeItem(key)
  const navigation = parent.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  if (navigation?.type !== 'reload') return false

  const saved = new URLSearchParams(previous)
  if (saved.get('address') !== parent.location.href || saved.get('map') !== page.location.pathname) return false

  camera.track({ x: Number(saved.get('x')), y: Number(saved.get('y')), k: Number(saved.get('k')) })
  camera.touched = true
  return true
}

function resolveTaskOwner(
  taskId: string,
  world: Pick<ArchitectureGraph, 'elements'>,
  items: readonly WorkItem[],
): { projectKey?: string; rawTaskId: string } {
  const colon = taskId.indexOf(':')
  if (colon > 0) {
    return { projectKey: taskId.slice(0, colon), rawTaskId: taskId.slice(colon + 1) }
  }
  const item = items.find(candidate => candidate.id === taskId)
  const elementId = item === undefined ? undefined : touchedElements(item, world)[0]
  const projectKey = elementId === undefined ? undefined : splitSupergraphId(elementId).projectKey
  return { projectKey, rawTaskId: taskId }
}

/** Connects an embedded `?embed=backlog` map to Backlog for task details, theme sync and camera restoration. */
export function bindEmbeddedHost(
  page: Window,
  options: {
    camera: MapCamera
    openView: (search: string) => void
    clearTask: () => void
    setTheme?: (mode: string) => void
  },
): EmbeddedHostBridge {
  const switcher = page.document.getElementById('project-switcher') as HTMLDetailsElement | null
  if (switcher !== null) bindPopover(switcher)
  listenForEmbeddedViews(page, options.openView)
  const backlogHost = page.parent !== page && new URLSearchParams(page.location.search).get('embed') === 'backlog'
  if (!backlogHost) return { restoredCamera: false, openTask: () => false }

  page.addEventListener('message', event => {
    if (event.source !== page.parent || event.origin !== page.location.origin) return
    const data = event.data as { gromaTheme?: unknown; gromaClearTask?: unknown } | null
    if (typeof data?.gromaTheme === 'string') {
      options.setTheme?.(data.gromaTheme)
      for (const anchor of page.document.querySelectorAll<HTMLAnchorElement>('#project-switcher a[href], .header-home[href]')) {
        const nextUrl = new URL(anchor.getAttribute('href')!, page.location.href)
        nextUrl.searchParams.set('theme', data.gromaTheme)
        anchor.setAttribute('href', `${nextUrl.pathname}${nextUrl.search}`)
      }
    }
    if (data?.gromaClearTask === true) options.clearTask()
  })

  return {
    restoredCamera: bindBacklogCamera(page, options.camera),
    openTask(taskId, world, items) {
      if (taskId === undefined) {
        page.parent.postMessage({ gromaCloseTask: true }, page.location.origin)
        return true
      }
      const { projectKey, rawTaskId } = resolveTaskOwner(taskId, world, items)
      page.parent.postMessage({
        gromaOpenTask: {
          taskId: rawTaskId,
          ...(projectKey === undefined ? {} : { projectKey }),
        },
      }, page.location.origin)
      return true
    },
  }
}
