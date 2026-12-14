/** Shared sizes and motion, standalone controls and compact scrollbars for every Web chrome surface. */
export const chromeCss = `
  :root {
    --chrome-radius: 10px;
    --control-radius: 6px;
    --chrome-motion: 260ms;
    --chrome-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .chrome-button {
    box-sizing: border-box;
    height: 32px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    border: 1px solid var(--hairline);
    border-radius: 6px;
    padding: 6px 10px;
    background: color-mix(in srgb, var(--paper) 35%, transparent);
    color: var(--muted);
    cursor: pointer;
  }
  .chrome-button:hover { color: var(--ink); background: var(--hover); }
  /* One text field look for the header: Search and the revision fields share it. The field's parent carries
     data-open while its list is open, or is an open details element, which gives the field its focus ring. */
  .chrome-field {
    height: 32px;
    display: flex;
    align-items: center;
    gap: 8px;
    border: 1px solid var(--hairline);
    border-radius: var(--control-radius);
    padding: 0 7px 0 10px;
    background: color-mix(in srgb, var(--paper) 60%, transparent);
    color: var(--muted);
  }
  [data-open] > .chrome-field, details[open] > .chrome-field {
    border-color: var(--highlight);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--highlight) 12%, transparent);
  }
  .chrome-field input {
    min-width: 0;
    flex: 1;
    border: 0;
    outline: 0;
    padding: 0;
    background: transparent;
    color: var(--ink);
    font: inherit;
  }
  .chrome-field input::placeholder { color: var(--muted); }
  .chrome-field input::-webkit-search-cancel-button { display: none; }
  * {
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, var(--ink) 38%, transparent) transparent;
  }
  *::-webkit-scrollbar { width: 4px; height: 4px; }
  *::-webkit-scrollbar-track, *::-webkit-scrollbar-corner { background: transparent; }
  *::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--ink) 38%, transparent); border-radius: 2px; }
  *::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--ink) 58%, transparent); }
`

/** Below this width the header is narrow: it names revisions by tag or short ID and drops the words it can do without. */
export const NARROW_HEADER = '(max-width: 1080px)'

/** Below this width the hierarchy and details overlay the map instead of taking camera space. */
export const MOBILE_MAP_WIDTH = 900
export const MOBILE_MAP = `(width < ${MOBILE_MAP_WIDTH}px)`

/** A small line icon that marks a control in the chrome. `body` is the SVG drawing inside a 24 by 24 box. */
export const controlIcon = (body: string, className = ''): string => `<svg class="control-icon${className === '' ? '' : ` ${className}`}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`

/** The size of every control icon. */
export const controlIconCss = '.control-icon { width: 14px; height: 14px; display: block; flex: none; }'

/** The mark of the revision field, on the map page and in the multi-project view. */
export const historyIcon = controlIcon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>', 'revision-history')

/** The graph paper a page outside the map lies on: setup and the multi-project view. */
export const graphPaper = 'background-image: repeating-linear-gradient(30deg, transparent 0 39px, var(--map-grid) 39px 40px), repeating-linear-gradient(150deg, transparent 0 39px, var(--map-grid) 39px 40px);'

/** The outline every floating chrome surface shares: the header and the two panes. */
export const chromeFrame = 'border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); border-radius: var(--chrome-radius); box-shadow: 0 4px 14px color-mix(in srgb, var(--ink) 6%, transparent);'

/**
 * The floating header bar of the map page and of the multi-project view: its frame, its place, and the row that
 * starts with the lockup and ends with the revision field. Both pages show it in the same place, so moving between a
 * project and the list of projects does not move the header.
 */
export const headerCss = `
  #header {
    position: absolute;
    top: 10px;
    right: 12px;
    left: 12px;
    height: 52px;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 0 16px;
    ${chromeFrame}
  }
  /* Keep blur off the popup ancestor so menus can blur the map and panes behind them. */
  #header::before {
    content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit;
    background: var(--chrome-surface); backdrop-filter: blur(14px); pointer-events: none;
  }
  #header > .header-context { flex: 1 1 auto; }
  .header-context { min-width: 0; display: flex; align-items: center; gap: 16px; }
  /* The lockup's text sits below its artwork's center, so align it optically with the header text. */
  .header-context > svg, .header-home > svg { height: 32px; width: auto; display: block; flex: none; transform: translateY(-1px); }
  .header-context > .time-machine { margin-left: auto; }
  /* The name of the multi-project view. On that view it is plain text. */
  .header-label { flex: none; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; white-space: nowrap; color: var(--ink); }
  /* On a project's page the lockup and the name are one link back to the view, and "/" leads on to the project's name. */
  .header-home { flex: none; display: flex; align-items: center; gap: 16px; color: inherit; text-decoration: none; }
  .header-home .header-label { color: var(--muted); transition: color var(--chrome-motion) var(--chrome-ease); }
  .header-home:hover .header-label, .header-home:focus-visible .header-label { color: var(--ink); }
  .header-home .header-label::after { content: '/'; margin-left: 16px; color: var(--muted); }
  /* A narrow header keeps its room for the revision field: the lockup alone stays as the link. */
  @media ${NARROW_HEADER} { .header-home .header-label { display: none; } }
  @media (prefers-reduced-motion: reduce) { .header-home .header-label { transition: none; } }
`

const foldSearch = 'flex-basis: 34px; min-width: 34px; overflow: hidden;'

/** On the map, the active project and revision share a row with search and camera controls. */
export const mapHeaderCss = `
  ${headerCss}
  /* Search shrinks before commit messages. A project switcher needs room for two short revision IDs. */
  #header > #web-search { flex: 0 1000 280px; min-width: 200px; }
  .header-context:has(#project-switcher) ~ #web-search { min-width: 104px; }
  #header > .header-actions { flex: none; }
  #header #stats, #header #zoom, #header .controls button { font-size: 12px; }
  #stats { display: contents; white-space: nowrap; }
  #stats .project-name { flex: none; color: var(--ink); }
  body[data-comparison] #stats .world-counts { display: none; }
  /* Show counts only when the rest of the header leaves enough space for them. */
  #stats .world-counts { container-type: inline-size; flex: 1 1 0px; width: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 10px; letter-spacing: 0.06em; }
  @container (max-width: 150px) { .world-counts > span { display: none; } }
  .header-actions { display: flex; align-items: center; gap: 8px; }
  .header-actions details > summary { border-color: transparent; background: transparent; }
  .header-utilities { display: flex; align-items: center; gap: 4px; border-left: 1px solid var(--hairline); padding-left: 8px; }
  #read-only { flex-shrink: 0; padding: 2px 8px; border: 1px solid var(--hairline); border-radius: 5px; color: var(--muted); font-size: 11px; white-space: nowrap; }
  body[data-embed="backlog"] .header-context > svg,
  body[data-embed="backlog"] .header-home > svg,
  body[data-embed="backlog"] .header-context:not(:has(.header-home)) #stats .project-name,
  body[data-embed="backlog"] #credits,
  body[data-embed="backlog"] #theme,
  body[data-embed="backlog"] #settings-menu:not(:has(#plugins-settings:not([hidden]))) { display: none; }
  body[data-embed="backlog"][data-comparison] .header-context:not(:has(#project-switcher, .header-home, #read-only)) > .time-machine { margin-left: 0; }
  #project-switcher { position: relative; flex: 0 1 auto; min-width: 44px; --popover-width: 260px; }
  #project-switcher summary { list-style: none; display: flex; align-items: center; gap: 7px; height: 32px; padding: 0 10px; border: 1px solid var(--hairline); border-radius: var(--control-radius); background: color-mix(in srgb, var(--paper) 60%, transparent); cursor: pointer; font-weight: 500; color: var(--ink); }
  #project-switcher summary::-webkit-details-marker { display: none; }
  #project-switcher summary > span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #project-switcher .switcher-short { display: none; }
  #project-switcher .switcher-chevron { flex: none; width: 6px; height: 6px; border-right: 1px solid currentColor; border-bottom: 1px solid currentColor; transform: rotate(45deg) translateY(-1px); color: var(--muted); }
  #project-switcher .anchored-popover { left: 0; right: auto; padding: 4px; max-height: 360px; overflow-y: auto; }
  #project-switcher a.anchored-option, #project-switcher span.anchored-option { display: flex; align-items: center; justify-content: space-between; gap: 8px; text-decoration: none; color: var(--ink); border-radius: 5px; padding: 6px 10px; }
  #project-switcher a.anchored-option[aria-current="page"] { background: var(--hover); font-weight: 600; }
  #project-switcher span.anchored-option { color: var(--muted); cursor: default; }
  #project-switcher .domain-tag { color: var(--muted); font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; }
  /* Keep the active project visible once. Shorten revision text before truncating the switcher. */
  #project-switcher ~ #stats .project-name { display: none; }
  #header #project-switcher ~ .time-machine { min-width: 134px; flex-shrink: 1000; }
  #header #project-switcher ~ .time-machine[data-open],
  body[data-comparison] #header #project-switcher ~ .time-machine { min-width: 230px; }
  #header .anchored-popover { top: calc(100% + 22px); }
  /* A superproject needs room for its switcher as well as Search and the comparison controls. */
  @media (max-width: 1560px) {
    #header:has(#project-switcher):has(#revision[data-editing]) > #web-search:not([data-open]) { ${foldSearch} }
  }
  @media (max-width: 1400px) {
    body:not([data-embed="backlog"]) #stats .world-counts { display: none; }
    #project-switcher .switcher-full { display: none; }
    #project-switcher .switcher-short { display: inline; }
  }
  @media (max-width: 1180px) {
    .header-context:has(#project-switcher) > svg { display: none; }
    body[data-embed="backlog"] #stats .world-counts { display: none; }
    body[data-embed="backlog"] .header-context:not(:has(#project-switcher, .header-home, #read-only)) > .time-machine { margin-left: 0; }
  }
  /* Collapse Search to its icon while choosing a comparison. It expands again on focus. */
  @media (max-width: 1320px) {
    #header > #web-search {
      transition: flex-basis var(--chrome-motion) var(--chrome-ease), min-width var(--chrome-motion) var(--chrome-ease);
    }
    #header:has(#revision[data-starting], .time-machine > .revision-compare:not([hidden])) > #web-search:not([data-open]) { ${foldSearch} }
  }
  @media ${NARROW_HEADER} {
    #header { gap: 12px; padding: 0 12px; }
    .header-context { gap: 10px; }
    /* The labelled buttons fold to their icons; each keeps its name in an aria-label. */
    #fit > span, #help > summary > span, #credits > summary > span { display: none; }
    /* Both short IDs must fit at 1000px, so Search may narrow to 120px here. */
    #header > #web-search { min-width: 120px; }
    #header:has(#revision[data-editing]) > #web-search:not([data-open]) { ${foldSearch} }
  }
  /* Below this width a pair's two short IDs fit only once Search folds to its icon as well. */
  @media (max-width: 1000px) {
    body[data-comparison] #header > #web-search:not([data-open]) { ${foldSearch} }
  }
`
