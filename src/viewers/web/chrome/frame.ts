import type { Point } from '../../../types.ts'
import { MOBILE_MAP_WIDTH } from '../atoms/chrome.ts'
import { welcomeCard } from './empty.ts'

interface Rect {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

export interface MapFrame {
  x: number
  y: number
  width: number
  height: number
}

/** The page elements whose boxes limit the camera frame. */
export interface FrameHosts {
  host: HTMLElement
  headerHost: HTMLElement
  hierarchyHost: HTMLElement
  detailsHost: HTMLElement
  detailsDock: HTMLElement
  emptyHost: HTMLElement
}

/** A task opened from the bar will occupy the details dock, even before Backlog has painted its panel. */
export function taskPinTarget(hosts: FrameHosts, barTop: number): Point {
  const width = hosts.host.clientWidth
  const x = width < MOBILE_MAP_WIDTH ? width / 2
    : (hosts.hierarchyHost.getBoundingClientRect().right + hosts.detailsDock.getBoundingClientRect().left) / 2
  return { x, y: (hosts.headerHost.getBoundingClientRect().bottom + barTop) / 2 }
}

/** Task heads also need to clear the view switch, map filters and work bar. */
export function pinArea(hosts: FrameHosts & { mapToolbar: HTMLElement; filters: HTMLElement }, barTop: number) {
  const top = hosts.mapToolbar.getBoundingClientRect().bottom
  const filters = hosts.filters.getBoundingClientRect()
  return {
    // In landscape the filters sit in the toolbar row, leaving the full map width below them.
    left: filters.top < top ? 0 : filters.right,
    top,
    right: hosts.detailsHost.inert || hosts.host.clientWidth < MOBILE_MAP_WIDTH ? hosts.host.clientWidth : hosts.detailsDock.offsetLeft,
    bottom: barTop || hosts.host.clientHeight,
  }
}

/** The camera frame measured from the page now: the whole map, or the safe area between visible chrome. */
export function measureFrame(hosts: FrameHosts, hudVisible: boolean): MapFrame {
  return mapFrame(
    hosts.host.getBoundingClientRect(),
    hosts.headerHost.getBoundingClientRect(),
    hosts.hierarchyHost.getBoundingClientRect(),
    { left: hosts.detailsDock.offsetLeft, hidden: hosts.detailsHost.inert },
    hudVisible,
    welcomeCard(hosts.emptyHost),
  )
}

/** The camera frame is either the whole map or the safe area between visible chrome, below a welcome card standing over it. */
export function mapFrame(
  map: Rect,
  header: Rect,
  hierarchy: Rect,
  details: { left: number; hidden: boolean },
  hudVisible: boolean,
  welcome?: { bottom: number },
): MapFrame {
  const sidePanels = hudVisible && map.width >= MOBILE_MAP_WIDTH
  const x = sidePanels ? hierarchy.right - map.left + 12 : 0
  const right = sidePanels && !details.hidden ? details.left - map.left - 12 : map.width
  const top = hudVisible ? header.bottom - map.top + 12 : 0
  const bottom = hudVisible ? map.height - 12 : map.height
  const y = welcome === undefined ? top : Math.max(top, welcome.bottom - map.top + 12)
  return { x, y, width: Math.max(right - x, 1), height: Math.max(bottom - y, 1) }
}
