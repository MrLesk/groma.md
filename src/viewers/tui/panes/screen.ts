import {
  BoxRenderable,
  FrameBufferRenderable,
  ScrollBoxRenderable,
  TextRenderable,
} from '@opentui/core'
import type { CliRenderer, RGBA } from '@opentui/core'

import { fitted } from '../atoms/text.ts'
import type { ViewerTheme } from '../atoms/theme.ts'
import { DETAILS_PANE_WIDTH, HIERARCHY_PANE_WIDTH, ROWS_ABOVE, ROWS_BELOW, type terminalLayout } from '../layout.ts'
import { pointerOptions, type PointerHandlers } from '../map/pointer.ts'
import { ZOOMS, type Zoom } from '../map/zoom.ts'
import type { ViewerFocus } from '../navigation.ts'
import { DETAILS_TABS, DETAILS_TAB_NAMES } from './details.ts'
import { accent, plain, quietText, styledLines, type Line, type PaneLines } from './text.ts'

/** Columns a hierarchy row may use: the pane minus its frame. */
export const HIERARCHY_CONTENT_WIDTH = HIERARCHY_PANE_WIDTH - 2
/** What a frame needs beside its title. It draws no title at all when that has less room. */
const TITLE_FRAME = 6

export interface DetailsView {
  title: string
  titleColor: RGBA
  /** The open tab; absent for flows and tasks, which have no tabs. */
  tab?: number
  tabCount?: number
  lines: PaneLines
  /** Scroll distance after revealing the selected link, or from the top without a link. */
  scroll: number
}

export interface ScreenView {
  /** The colours of the panes, and those of the rows above and below the map. */
  theme: ViewerTheme
  band: ViewerTheme
  panes: ReturnType<typeof terminalLayout>
  focus: ViewerFocus
  path: Line
  /** The name of each of ZOOMS; none while there is nothing to zoom. */
  zooms: readonly Line[]
  /** The rows under the map: what is lit, what it has to do with the rest, and the keys. */
  rows: readonly Line[]
  /** Absent while the hierarchy pane is folded. */
  hierarchy: PaneLines | undefined
  /** The kind legend under the tree; absent in Work focus. */
  legend: Line[] | undefined
  /** Absent while the details pane is folded. */
  details: DetailsView | undefined
}

export interface Screen {
  /** The map's own buffer; the painter draws in its local cells. */
  map: FrameBufferRenderable
  apply(view: ScreenView): void
}

export interface ScreenHandlers extends PointerHandlers {
  /** The terminal or the map has another size. */
  onResize(): void
  /** A click on a hierarchy row, by the id the row stands for. */
  onHierarchyRow(id: string): void
  /** A click on the name of a zoom. */
  onZoomName(zoom: Zoom): void
}

const noFill = { shouldFill: false } as const

interface ScrollPane {
  box: ScrollBoxRenderable
  text: TextRenderable
  /** Scrolls to the row; repeated once the toolkit has laid out new content, since it clamps to the old size. */
  show(row: () => number): void
}

function scrollPane(renderer: CliRenderer, paddingX: number, onRow?: (row: number) => void): ScrollPane {
  const box = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    scrollX: false,
    scrollY: true,
    focusable: false,
    rootOptions: noFill,
    wrapperOptions: noFill,
    viewportOptions: noFill,
    contentOptions: { ...noFill, paddingX },
  })
  // The panes scroll from state; the toolkit's scrollbar would take a column and follow the mouse.
  box.verticalScrollBar.visible = false
  box.horizontalScrollBar.visible = false
  let wanted = () => 0
  const scrollAfterLayout = (): void => {
    if (!box.isDestroyed) box.scrollTo(wanted())
  }
  const text = new TextRenderable(renderer, {
    wrapMode: 'none',
    content: '',
    onMouseDown(event) {
      onRow?.(event.y - text.y)
    },
  })
  box.add(text)
  return {
    box,
    text,
    show(row) {
      wanted = row
      box.scrollTo(row())
      // Content height is final after the frame, including a short diff returning to a long record.
      renderer.off('frame', scrollAfterLayout)
      renderer.once('frame', scrollAfterLayout)
    },
  }
}

/** The selection's available details tabs, with the open tab accented. */
function tabLine(theme: ViewerTheme, open: number, count = 3): Line {
  return DETAILS_TABS.slice(0, count).flatMap((tab, index) => [
    plain(theme, index === 0 ? ' ' : '  '),
    index === open ? accent(theme, DETAILS_TAB_NAMES[tab]) : quietText(theme, DETAILS_TAB_NAMES[tab]),
  ])
}

/** Reveal the whole selected item before applying any explicit reading scroll. */
export function detailsScrollOffset(pane: PaneLines, requested: number, height: number, previous = 0): number {
  const maxScroll = Math.max(0, pane.lines.length - height)
  let top = 0
  if (pane.cursor !== undefined) {
    const rows = Math.min(height, pane.cursorHeight ?? 1)
    const minimum = Math.max(0, pane.cursor + rows - height)
    const maximum = Math.min(maxScroll, pane.cursor)
    top = Math.max(minimum, Math.min(previous, maximum))
  }
  return Math.max(0, Math.min(top + requested, maxScroll))
}

/** The top row: where the reader is, then the names of the zooms. */
function topBand(renderer: CliRenderer, onZoomName: (zoom: Zoom) => void) {
  const box = new BoxRenderable(renderer, { height: ROWS_ABOVE, flexDirection: 'row' })
  const path = new TextRenderable(renderer, { height: 1, flexGrow: 1, content: '', wrapMode: 'none', selectable: false })
  const names = ZOOMS.map(zoom => new TextRenderable(renderer, {
    height: 1, flexShrink: 0, content: '', wrapMode: 'none', selectable: false, onMouseUp: () => onZoomName(zoom),
  }))
  box.add(path)
  for (const name of names) box.add(name)
  return {
    box,
    apply({ band, path: line, zooms }: ScreenView): void {
      box.backgroundColor = band.background
      path.content = styledLines([[plain(band, ' '), ...line]])
      for (const [index, name] of names.entries()) {
        const line = zooms[index]
        name.visible = line !== undefined
        name.content = styledLines([line ?? []])
      }
    },
  }
}

/**
 * The screen as toolkit renderables: the path and the zooms, then the hierarchy pane, the map and the details pane
 * side by side, then the rows about what is lit and the keys. Panes reserve their columns and never cover the map.
 */
export function mountScreen(renderer: CliRenderer, handlers: ScreenHandlers): Screen {
  const root = new BoxRenderable(renderer, {
    id: 'groma-screen', width: '100%', height: '100%', flexDirection: 'column', onSizeChange: handlers.onResize, ...noFill,
  })
  const top = topBand(renderer, handlers.onZoomName)
  const body = new BoxRenderable(renderer, { flexGrow: 1, flexDirection: 'row', ...noFill })
  const bottom = new BoxRenderable(renderer, { height: ROWS_BELOW, flexShrink: 0 })
  const rows = new TextRenderable(renderer, { content: '', wrapMode: 'none', selectable: false })
  bottom.add(rows)

  const hierarchyBox = new BoxRenderable(renderer, {
    width: HIERARCHY_PANE_WIDTH, height: '100%', flexDirection: 'column', border: true, borderStyle: 'rounded', ...noFill,
  })
  let hierarchyIds: readonly (string | undefined)[] | undefined
  const hierarchy = scrollPane(renderer, 0, row => {
    const id = hierarchyIds?.[row]
    if (id !== undefined) handlers.onHierarchyRow(id)
  })
  const legend = new TextRenderable(renderer, { height: 3, content: '', wrapMode: 'none' })
  hierarchyBox.add(hierarchy.box)
  hierarchyBox.add(legend)

  const map: FrameBufferRenderable = new FrameBufferRenderable(renderer, {
    width: 1, height: 1, flexGrow: 1, onSizeChange: handlers.onResize, ...pointerOptions(handlers, () => map),
  })
  map.height = '100%'

  const detailsBox = new BoxRenderable(renderer, {
    width: DETAILS_PANE_WIDTH, height: '100%', flexDirection: 'column', border: true, borderStyle: 'rounded', ...noFill,
  })
  const tabs = new TextRenderable(renderer, { height: 1, content: '', wrapMode: 'none' })
  const details = scrollPane(renderer, 1)
  detailsBox.add(tabs)
  detailsBox.add(details.box)

  for (const pane of [hierarchyBox, map, detailsBox]) body.add(pane)
  for (const part of [top.box, body, bottom]) root.add(part)
  renderer.root.add(root)

  // Keep each reading view's position while a source or diff temporarily occupies the pane.
  const readingOffsets = new Map<string, number>()
  let hierarchyOffset = 0
  const applyDetails = ({ theme, details: view, panes: { detailsWidth } }: ScreenView): void => {
    detailsBox.width = detailsWidth
    detailsBox.visible = view !== undefined
    if (view === undefined) return
    detailsBox.title = ` ${fitted(view.title, detailsWidth - TITLE_FRAME)} `
    detailsBox.titleColor = view.titleColor
    tabs.visible = view.tab !== undefined
    if (view.tab !== undefined) tabs.content = styledLines([tabLine(theme, view.tab, view.tabCount)])
    details.text.content = styledLines(view.lines.lines)
    const key = `${view.title}:${view.tab ?? ''}`
    details.show(() => {
      const height = details.box.viewport.height
      const base = detailsScrollOffset(view.lines, 0, height, readingOffsets.get(key) ?? 0)
      readingOffsets.set(key, base)
      return detailsScrollOffset(view.lines, view.scroll, height, base)
    })
  }

  return {
    map,
    apply(view) {
      const { theme, band } = view
      top.apply(view)
      bottom.backgroundColor = band.background
      rows.content = styledLines(view.rows.map(row => [plain(band, ' '), ...row]))
      map.visible = view.panes.map
      hierarchyBox.visible = view.hierarchy !== undefined
      hierarchyBox.borderColor = view.focus === 'hierarchy' ? theme.selected : theme.quiet
      detailsBox.borderColor = view.focus === 'details' ? theme.selected : theme.quiet
      hierarchyBox.title = view.focus === 'hierarchy' ? ' Hierarchy · keys ' : ' Hierarchy '
      hierarchyIds = view.hierarchy?.ids
      if (view.hierarchy !== undefined) {
        hierarchy.text.content = styledLines(view.hierarchy.lines)
        hierarchy.show(() => {
          hierarchyOffset = detailsScrollOffset(view.hierarchy!, 0, hierarchy.box.viewport.height, hierarchyOffset)
          return hierarchyOffset
        })
      }
      legend.visible = view.legend !== undefined
      legend.content = styledLines(view.legend ?? [])
      applyDetails(view)
    },
  }
}
