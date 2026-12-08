import { splitSupergraphId } from '../../supergraph-id.ts'
import type { ArchitectureGraph, WorkItem } from '../../types.ts'
import { touchedElements } from '../../work/pins.ts'
import { bindPopover } from './atoms/popover.ts'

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
  openTask(taskId: string | undefined, world: Pick<ArchitectureGraph, 'elements'>, items: readonly WorkItem[]): boolean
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

/** Connects an embedded `?embed=backlog` map to the host Backlog Web UI for task slide-overs and live theme sync. */
export function bindEmbeddedHost(
  page: Window,
  options: { openView: (search: string) => void; clearTask: () => void; setTheme?: (mode: string) => void },
): EmbeddedHostBridge {
  const switcher = page.document.getElementById('project-switcher') as HTMLDetailsElement | null
  if (switcher !== null) bindPopover(switcher)
  listenForEmbeddedViews(page, options.openView)
  const backlogHost = page.parent !== page && new URLSearchParams(page.location.search).get('embed') === 'backlog'
  if (!backlogHost) return { openTask: () => false }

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
    openTask(taskId, world, items) {
      if (taskId === undefined) {
        page.parent.postMessage({ gromaCloseTask: true }, page.location.origin)
        return true
      }
      const { projectKey, rawTaskId } = resolveTaskOwner(taskId, world, items)
      page.parent.postMessage({
        gromaOpenTask: {
          taskId: rawTaskId,
          ...(projectKey === undefined || projectKey === 'root' ? {} : { projectKey }),
        },
      }, page.location.origin)
      return true
    },
  }
}
