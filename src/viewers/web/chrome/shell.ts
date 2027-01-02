import { ownsDetails, primarySelection } from '../selection.ts'
import type { Selection } from '../selection.ts'
import { MOBILE_MAP, MOBILE_MAP_WIDTH } from '../atoms/chrome.ts'
import { bindPopover } from '../atoms/popover.ts'
import { animateControl } from './motion.ts'
import { bindShortcuts, type ShortcutActions } from './shortcuts.ts'

/** How far one press of a zoom button or key zooms. */
const ZOOM_STEP = 1.25

/** The zoom and fit actions the header's buttons and the map keys share: each gives its button brief feedback, then moves the camera. */
export function cameraActions(camera: { zoomBy(factor: number): void; refit(): void }): Pick<ShortcutActions, 'zoomIn' | 'zoomOut' | 'fit'> {
  const press = (id: string, kind: 'fit' | 'zoom'): void => animateControl(document.getElementById(id)!, kind)
  return {
    zoomIn: () => { press('zoom-in', 'zoom'); camera.zoomBy(ZOOM_STEP) },
    zoomOut: () => { press('zoom-out', 'zoom'); camera.zoomBy(1 / ZOOM_STEP) },
    fit: () => { press('fit', 'fit'); camera.refit() },
  }
}

/** Buttons and keys use the same actions; shell events stay outside map orchestration. */
export function bindChromeActions(actions: ShortcutActions): void {
  bindShortcuts(actions)
  document.getElementById('zoom-in')!.addEventListener('click', actions.zoomIn)
  document.getElementById('zoom-out')!.addEventListener('click', actions.zoomOut)
  document.getElementById('fit')!.addEventListener('click', actions.fit)
  document.getElementById('details-close')!.addEventListener('click', actions.deselect)
  bindPopover(document.getElementById('help')!)
  bindPopover(document.getElementById('credits')!)
  // Only a workspace map outside Backlog has a project switcher.
  const switcher = document.getElementById('project-switcher')
  if (switcher !== null) bindPopover(switcher)
}

/** The page elements map orchestration paints into, looked up once. */
export function pageHosts() {
  const byId = (id: string) => document.getElementById(id)!
  return {
    host: byId('map'),
    mapToolbar: byId('map-toolbar'),
    filters: byId('c4-filter'),
    headerHost: byId('header'),
    hierarchyHost: byId('hierarchy'),
    treeHost: byId('tree'),
    flowsHost: byId('flows'),
    statsHost: byId('stats'),
    revisionBox: byId('revision'),
    searchRoot: byId('web-search'),
    detailsHost: byId('details'),
    detailsDock: byId('details-dock'),
    zoomHost: byId('zoom'),
    hierarchyContent: byId('hierarchy-content'),
    hierarchyToggle: byId('hierarchy-toggle') as HTMLButtonElement,
    emptyHost: byId('empty'),
  }
}

export interface WebShell {
  readonly mobile: boolean
  paint(selection: Selection): void
  setHud(visible: boolean): void
}

/** Files start wider; an explicit width choice belongs to the panel, not its content. */
export function createDetailsExpansion() {
  let choice: boolean | undefined
  return {
    expanded(fileOpen: boolean): boolean { return choice ?? fileOpen },
    toggle(fileOpen: boolean): void { choice = !(choice ?? fileOpen) },
  }
}

/** Owns shell visibility; selection remains the only authority for inspector visibility. */
export function createWebShell(
  root: HTMLElement,
  hierarchyContent: HTMLElement,
  hierarchyToggle: HTMLButtonElement,
  details: HTMLElement,
  map: HTMLElement | SVGSVGElement,
): WebShell {
  // The room a classic scrollbar takes between the pane's border and its content; none with overlay scrollbars.
  details.style.setProperty('--details-gutter', `${details.offsetWidth - details.clientWidth - 2 * details.clientLeft}px`)
  const mobile = matchMedia(MOBILE_MAP)
  // The draft menu loses its labels below 520px between the two panels.
  const narrowDesktop = matchMedia('(width <= 1348px)')
  let draftFold = false
  let desktopHierarchyOpen = true
  let previousSelection: Selection = { kind: 'none' }
  const expansion = createDetailsExpansion()
  const close = details.querySelector<HTMLButtonElement>('#details-close')!
  const closeIcon = close.firstElementChild!
  const expand = details.querySelector<HTMLButtonElement>('#details-expand')!

  const paintExpansion = (): void => {
    const expanded = expansion.expanded(details.classList.contains('file-open'))
    root.classList.toggle('details-expanded', expanded)
    expand.setAttribute('aria-expanded', String(expanded))
    expand.title = expanded ? 'Collapse details' : 'Expand details'
    expand.setAttribute('aria-label', expand.title)
  }
  expand.addEventListener('click', () => {
    expansion.toggle(details.classList.contains('file-open'))
    paintExpansion()
  })

  const showHierarchy = (hierarchyOpen: boolean): void => {
    root.classList.toggle('hierarchy-collapsed', !hierarchyOpen)
    hierarchyContent.toggleAttribute('inert', !hierarchyOpen)
    hierarchyContent.setAttribute('aria-hidden', String(!hierarchyOpen))
    hierarchyToggle.setAttribute('aria-expanded', String(hierarchyOpen))
    hierarchyToggle.setAttribute('aria-label', hierarchyOpen ? 'Collapse hierarchy' : 'Expand hierarchy')
  }

  hierarchyToggle.addEventListener('click', () => {
    const open = hierarchyContent.inert
    if (!mobile.matches && !draftFold) desktopHierarchyOpen = open
    showHierarchy(open)
  })
  const fitPanels = (selection: Selection, resize = false): void => {
    const drawing = root.hasAttribute('data-drawing')
    const back = mobile.matches && drawing
    if (back !== close.classList.contains('back-to-drawing')) {
      close.classList.toggle('back-to-drawing', back)
      close.setAttribute('aria-label', back ? 'Back to drawing' : 'Close details')
      close.replaceChildren(back ? 'Back to drawing' : closeIcon)
    }
    const fold = narrowDesktop.matches && (drawing || selection.kind === 'draft')
    // Fold on entry only. A person can reopen the hierarchy while working in the draft.
    if (resize || fold !== draftFold) showHierarchy(!mobile.matches && !fold && desktopHierarchyOpen)
    draftFold = fold
  }
  const resize = () => fitPanels(previousSelection, true)
  mobile.addEventListener('change', resize)
  narrowDesktop.addEventListener('change', resize)
  resize()

  return {
    get mobile() { return mobile.matches },
    setHud(visible) {
      root.classList.toggle('hud-hidden', !visible)
    },
    paint(selection) {
      paintExpansion()
      fitPanels(selection)
      if (selection.kind !== previousSelection.kind || primarySelection(selection) !== primarySelection(previousSelection)) {
        details.scrollTop = 0
      }
      previousSelection = selection
      const open = ownsDetails(selection)
      if (mobile.matches && open && !hierarchyContent.inert) showHierarchy(false)
      const ownedFocus = details.contains(document.activeElement)
      root.classList.toggle('details-hidden', !open)
      details.toggleAttribute('inert', !open)
      details.setAttribute('aria-hidden', String(!open))
      if (!open && ownedFocus) map.focus({ preventScroll: true })
    },
  }
}

export const detailsPanelCss = `
  /* The dock reserves the normal map frame; its reader expands over that frame. */
  #details-dock { position: absolute; top: 74px; bottom: 12px; right: 12px; width: var(--details-column); z-index: 10; pointer-events: none; }
  #details-dock[data-backlog-task] #details { display: none; }
  #details {
    --details-width: var(--details-column);
    --details-file-width: calc(var(--chrome-width) - var(--hierarchy-inset) - 36px);
    position: absolute; inset: 0 0 0 auto; width: var(--details-width); min-height: 0;
    overflow: hidden auto; scrollbar-gutter: stable; padding: 22px 24px; pointer-events: auto;
    opacity: 1; transform: translateX(0); visibility: visible;
    transition: opacity var(--chrome-motion) var(--chrome-ease), transform var(--chrome-motion) var(--chrome-ease), width var(--chrome-motion) var(--chrome-ease), visibility 0s linear 0s;
  }
  body.details-hidden #details {
    opacity: 0; transform: translateX(calc(100% + 12px)); visibility: hidden; pointer-events: none;
    transition: opacity var(--chrome-motion) var(--chrome-ease), transform var(--chrome-motion) var(--chrome-ease), visibility 0s linear var(--chrome-motion);
  }
  body.details-expanded #details { --details-width: min(calc(640px + 48px + 2px), calc(var(--chrome-width) - 24px)); }
  body.details-expanded #details.file-open { --details-width: var(--details-file-width); }
  /*
   * Layout uses the final width while the frame animates, so text never rewraps mid-motion. That width
   * leaves out the room a scrollbar takes inside the pane (--details-gutter, measured by the shell), so
   * the content is never wider than what shows.
   */
  #details { --details-content: calc(var(--details-width) - var(--details-gutter, 0px)); }
  #details > :is(.meta, h1, .tabs, .body) { width: calc(var(--details-content) - 50px); }
  #details > .flow-back { max-width: calc(var(--details-content) - 50px); }
  #details.file-open > :is(h1, .tabs) { width: calc(var(--details-content) - 46px); }
  #details.file-open > .body { width: calc(var(--details-content) - 2px); }
  #details > .meta { padding-right: 76px; min-height: 32px; }
  #details > .details-controls { position: sticky; top: 0; height: 0; flex-shrink: 0; order: -2; z-index: 2; }
  #details.file-open > .details-controls { margin: 0 24px; }
  #details-expand, #details-close {
    position: absolute; top: -10px; width: 32px; height: 32px; padding: 0;
    display: grid; place-items: center; border: 1px solid var(--hairline);
    border-radius: var(--control-radius); background: color-mix(in srgb, var(--paper) 35%, transparent);
  }
  #details-close { right: -12px; }
  #details-expand { right: 28px; }
  #details-expand:hover, #details-close:hover { background: var(--hover); }
  #details-expand .collapse-arrows, #details-expand[aria-expanded="true"] .expand-arrows { display: none; }
  #details-expand[aria-expanded="true"] .collapse-arrows { display: block; }
  #details.file-open > .file-toolbar { width: calc(var(--details-content) - 136px); margin-right: 112px; }
  #details.file-open .file-context { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  @media (min-width: 1800px) {
    #details { --details-file-width: 960px; }
  }
  @media (max-width: 1024px) {
    /* Fixed to the window here, so the dock adds an embedding page's chrome inset itself. */
    #details-dock {
      position: fixed; width: min(var(--details-column), calc(var(--chrome-width) - 24px));
      top: calc(74px + var(--chrome-inset, 0px)); right: calc(12px + var(--chrome-inset, 0px)); bottom: calc(12px + var(--chrome-inset, 0px));
    }
    #details { --details-width: min(var(--details-column), calc(var(--chrome-width) - 24px)); --details-file-width: calc(var(--chrome-width) - 24px); }
  }
  @media (prefers-reduced-motion: reduce) {
    #details, body.details-hidden #details { transition: none; }
  }
`

/** The two viewers share a map layout. Only Backlog replaces the contents of the details dock. */
export const mobileMapCss = `
  @media ${MOBILE_MAP} {
    body { --panel-top: 74px; }
    #details-close.back-to-drawing { width: auto; padding: 0 10px; white-space: nowrap; background: var(--paper); }
    body[data-drawing] #details-expand { right: 132px; }
    body[data-drawing] #details > .meta { padding-right: 180px; }
    body:is(:not(.details-hidden), :has(#details-dock[data-backlog-task])) #hierarchy,
    body:is(:not(.details-hidden), :not(.hierarchy-collapsed), :has(#details-dock[data-backlog-task]))
      :is(#map-toolbar, #c4-filter, #work, #changes, #empty, #draw-bar) { visibility: hidden; }
    body:not(.hud-hidden) #empty:not(.has-architecture) { left: 0; right: 0; }
    #empty.has-architecture { top: calc(var(--panel-top) + 56px + var(--chrome-inset, 0px)); }
    #hierarchy, body #map-toolbar { top: var(--panel-top); }
    #details-dock { top: calc(var(--panel-top) + var(--chrome-inset, 0px)); }
    #hierarchy { width: min(360px, calc(var(--chrome-width) - 24px)); }
    body.hierarchy-collapsed #hierarchy { width: 46px; bottom: auto; transform: none; }
    body.hierarchy-collapsed #hierarchy-title { justify-content: center; padding: 0; border: 0; }
    body.hierarchy-collapsed :is(#hierarchy-content, #hierarchy-title .pane-label, #add) { display: none; }
    body.hierarchy-collapsed #hierarchy-toggle { width: 44px; height: 44px; border: 0; }
    body #map-toolbar { left: 68px; right: 12px; max-width: none; gap: 8px; }
    #c4-filter { left: 12px; top: calc(var(--panel-top) + 56px); }
    body #work, body #changes, body #draw-space {
      left: calc(12px + var(--window-inset, 0px)); right: calc(12px + var(--window-inset, 0px));
      max-width: calc(var(--chrome-width) - 24px);
    }
    .anchored-popover.map-menu { left: auto; right: 0; width: min(340px, calc(var(--chrome-width) - 24px)); max-height: calc(100dvh - var(--panel-top) - 72px); }

    #header { gap: 8px; padding: 0 8px; }
    .header-context { gap: 6px; }
    .header-context > svg { display: none; }
    #stats .project-name { min-width: 0; flex-shrink: 1; text-overflow: ellipsis; overflow: hidden; }
    #header > #web-search:not([data-open]) { flex: 0 0 34px; min-width: 34px; overflow: hidden; }
    #web-search:not([data-open]) .search-shortcut { display: none; }
    #header > #web-search[data-open] { flex: 1; min-width: 0; }
    #header:has(#web-search[data-open]) .header-context { display: none; }
    #header .anchored-popover {
      position: fixed; top: calc(var(--panel-top) + var(--chrome-inset, 0px)); left: 50%; right: auto; translate: -50% 0;
      width: min(var(--popover-width, 480px), calc(var(--chrome-width) - 24px));
      max-height: calc(100dvh - var(--panel-top) - 16px); overflow-y: auto;
    }
    #header #settings-options { overflow: visible; }
    #header #settings-menu #theme .theme-menu { position: absolute; top: calc(100% + 10px); right: 0; left: 0; width: auto; translate: none; }
  }
  @media (width < 700px) {
    body { --panel-top: 106px; }
    #header { height: 86px; display: grid; grid-template-columns: minmax(0, 1fr) 34px; gap: 6px; padding: 6px; }
    #header > #web-search[data-open], #header > .header-actions { grid-column: 1 / -1; }
    #header #project-switcher ~ .time-machine { min-width: 0; }
    #header .header-actions { gap: 4px; }
    #header .header-utilities { gap: 2px; padding-left: 4px; }
    #map-controls { order: -1; margin-right: auto; }
    #map-controls #fit, #header .chrome-button { width: 32px; padding: 0; justify-content: center; }
    #header #zoom { min-width: 42px; padding: 0 4px; }
    #help .help-panel { grid-template-columns: 1fr; }
    #help .help-shortcuts { border: 0; }
    #web-search .anchored-popover-footer { display: none; }
    #web-search .search-results { max-height: none; }
    #web-search .search-name { grid-column: 3 / -1; }
    #web-search .search-meta { grid-area: 2 / 4; }
    #web-search .search-path { grid-area: 2 / 3; }
  }
  /* On short landscape screens the filters fit beside the view switch. */
  @media (540px <= width < ${MOBILE_MAP_WIDTH}px) and (height < 366px) {
    body #map-toolbar { right: 212px; }
    #c4-filter { top: var(--panel-top); left: auto; right: 12px; flex-direction: row; }
    .anchored-popover.map-menu { max-width: calc(var(--chrome-width) - 224px); }
  }
  @media (width < 540px) and (height < 366px) {
    #c4-filter { bottom: 12px; overflow-y: auto; }
    #c4-filter button { flex: none; }
  }
  @media (width < 365px) {
    #header #zoom { display: none; }
  }
  @media (width < 408px) {
    #details-expand { display: none; }
    body[data-drawing] #details > .meta { padding-right: 140px; }
    #details > .meta { padding-right: 36px; }
    #details .write-entries.of-pane { right: 52px; }
    #details:has(.write-entries.of-pane) > .meta { padding-right: 100px; }
    #details:has(.write-entries.of-pane > :nth-child(2)) > .meta { padding-right: 210px; }
  }
`
