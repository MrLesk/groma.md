import { fontCss } from './atoms/fonts/index.ts'
import { floatingBarCss } from './atoms/floating-bar.ts'
import { settingsControl, settingsCss } from './settings/control.ts'
import { settingsDialogCss } from './atoms/settings-dialog.ts'
import { duplicatesCss } from './duplicates/view.ts'
import { pluginSettingsCss } from './settings/plugins.ts'
import { projectReviewControl, projectReviewCss } from './review/control.ts'
import { readFileSync } from 'node:fs'

import lockup from './atoms/lockup.svg' with { type: 'text' }
import backlogMarkFile from './work/backlog-mark.png' with { type: 'file' }

import type { C4Kind } from '../../types.ts'
import { chromeCss, chromeFrame, controlIcon, controlIconCss, headerCss, historyIcon } from './atoms/chrome.ts'
import { escaped } from './atoms/escape.ts'
import { anchoredPopoverCss } from './atoms/popover.ts'
import { kindGlyph, kindLabel } from '../atoms/kind.ts'
import { AUTO_THEME, shownTheme, type ThemeDefinition } from '../../themes/definition.ts'
import { cssBlock, webFontFamily } from './atoms/theme.ts'
import { addDialogCss } from './chrome/add.ts'
import { creditsControl, creditsCss } from './chrome/credits.ts'
import { editorCss } from './editing/gestures.ts'
import { emptyState, emptyStateCss } from './chrome/empty.ts'
import { mapDebugCss } from './chrome/map-debug.ts'
import { mapViewControl, mapViewCss } from './chrome/map-view.ts'
import { c4FilterControl, c4FilterCss } from './chrome/c4-filter.ts'
import { tagFocusCss } from './tags/tag-focus.ts'
import { tagListCss } from './tags/tag-list.ts'
import { choiceFieldCss } from './organisms/choice-field.ts'
import { colorSwatchesCss } from './organisms/color-swatches.ts'
import { iconPickerCss } from './organisms/icon-picker.ts'
import { glyphCss } from './icons/glyph-element.ts'
import { motionCss } from './chrome/motion.ts'
import { detailsPanelCss } from './chrome/shell.ts'
import { flowRowCss } from './flow/row.ts'
import { mapCss } from './iso/painting/style.ts'
import { factRowCss } from './atoms/fact-row.ts'
import { writeFormCss } from './atoms/write-form.ts'
import { writeViewCss } from './organisms/write-view.ts'
import { tagsFieldCss } from './tags/tags-field.ts'
import { selectionDetailsCss } from './organisms/selection-details.ts'
import { relationshipCardCss } from './organisms/relationship-card.ts'
import { tipCss } from './organisms/tip.ts'
import type { WebBootPayload } from './payload.ts'
import { projectEditorCss } from './project/editor.ts'
import { fileDiffCss } from './source/diff-view.ts'
import { comparisonControlCss } from './comparison/control.ts'
import { hierarchyComparisonCss } from './organisms/hierarchy.ts'
import { comparisonDetailsCss } from './comparison/details.ts'
import { revisionControl, revisionCss } from './revision/view.ts'
import { searchControl, searchCss } from './search/view.ts'
import { highlightCss } from './source/highlight.ts'
import { sourceCss } from './source/view.ts'
import { sharingMetadata } from './sharing/metadata.ts'
import { readTheme } from './url.ts'
import { taskDiffCss } from './task-diff/view.ts'
import { backlogMarkCss } from './work/backlog-mark.ts'
import { workBadgeCss } from './work/badge.ts'
import { workDetailsCss } from './work/component-tasks.ts'
import { workCss } from './work/island.ts'
import { pinsCss } from './work/pins.ts'

const backlogMark = readFileSync(backlogMarkFile).toString('base64')

const fitIcon = controlIcon('<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>')
const moonIcon = controlIcon('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/>')
const sunIcon = controlIcon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/>')
const blueprintIcon = controlIcon('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>')
const autoIcon = controlIcon('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>')
const searchIcon = controlIcon('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>')
const revisionLoader = controlIcon('<path d="M21 12a9 9 0 1 1-9-9"/>', 'revision-loader')
const closeIcon = controlIcon('<path d="M18 6 6 18M6 6l12 12"/>')
const expandIcon = controlIcon('<path d="M10 12H3m4-4-4 4 4 4M14 12h7m-4-4 4 4-4 4"/>', 'expand-arrows')
const collapseIcon = controlIcon('<path d="M3 12h7m-4-4 4 4-4 4M21 12h-7m4-4-4 4 4 4"/>', 'collapse-arrows')
const hierarchyIcon = controlIcon('<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>', 'hierarchy-chevron')
const infoIcon = controlIcon('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>')
const helpIcon = controlIcon('<circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>')

const legendKinds: C4Kind[][] = [
  ['actor', 'system'],
  ['container', 'component'],
]

const style = `
  ${fontCss}
  ${pluginSettingsCss}${duplicatesCss}${projectReviewCss}${settingsCss}${settingsDialogCss}
  :root {
    --backlog-mark-image: url("data:image/png;base64,${backlogMark}");
    --tree-step: 16px;
    --hierarchy-column: clamp(280px, 27vw, 360px);
    --details-column: clamp(360px, 32vw, 420px);
    --hierarchy-inset: var(--hierarchy-column);
    --details-inset: var(--details-column);
  }
  html { margin: 0; height: 100%; overflow-x: auto; overflow-y: hidden; background: var(--paper); }
  *, *::before, *::after { box-sizing: border-box; }
  /*
   * The chrome is placed from the body's edges and the map from the window's, so an inset moves only the chrome.
   * Chrome placed from the window instead, like the work island in the map, adds the inset itself, and chrome sized
   * from the window uses --chrome-width, the window width less the inset on both sides.
   */
  body {
    --chrome-width: calc(100vw - 2 * var(--chrome-inset, 0px));
    margin: var(--chrome-inset, 0px);
    height: calc(100% - 2 * var(--chrome-inset, 0px));
    min-width: 900px;
    overflow: hidden;
    background: transparent;
    position: relative;
    font-family: ${webFontFamily};
    font-size: 12px;
    line-height: 1.5;
    color: var(--ink);
  }
  body[data-embed="backlog"] { min-width: 0; }
  body[data-embed="backlog"] .header-context > svg,
  body[data-embed="backlog"] .header-home > svg,
  body[data-embed="backlog"] .header-context:not(:has(.header-home)) #stats .project-name,
  body[data-embed="backlog"] #credits,
  body[data-embed="backlog"] #theme,
  body[data-embed="backlog"] #settings-menu:not(:has(#plugins-settings:not([hidden]))) { display: none; }
  body[data-embed="backlog"][data-comparison] .header-context:not(:has(#project-switcher, .header-home, #read-only)) > .time-machine { margin-left: 0; }
  #project-switcher { position: relative; flex: none; --popover-width: 260px; }
  #project-switcher summary { list-style: none; display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 10px; border: 1px solid var(--hairline); border-radius: var(--control-radius); background: color-mix(in srgb, var(--paper) 60%, transparent); cursor: pointer; font-weight: 500; color: var(--ink); }
  #project-switcher summary::-webkit-details-marker { display: none; }
  #project-switcher .switcher-chevron { width: 6px; height: 6px; border-right: 1px solid currentColor; border-bottom: 1px solid currentColor; transform: rotate(45deg) translateY(-1px); color: var(--muted); }
  #project-switcher .anchored-popover { left: 0; right: auto; padding: 4px; max-height: 360px; overflow-y: auto; }
  #project-switcher a.anchored-option, #project-switcher span.anchored-option { display: flex; align-items: center; justify-content: space-between; gap: 8px; text-decoration: none; color: var(--ink); border-radius: 5px; padding: 6px 10px; }
  #project-switcher a.anchored-option[aria-current="page"] { background: var(--hover); font-weight: 600; }
  #project-switcher span.anchored-option { color: var(--muted); cursor: default; }
  #project-switcher .domain-tag { color: var(--muted); font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; }
  .repository-link { color: var(--ink); text-decoration: underline; text-underline-offset: 2px; }
  body.hierarchy-collapsed { --hierarchy-inset: 44px; }
  body.details-hidden { --details-inset: 0px; }
  body[data-delivery="published"] .project-edit { display: none; }
  #read-only { flex-shrink: 0; padding: 2px 8px; border: 1px solid var(--hairline); border-radius: 5px; color: var(--muted); font-size: 11px; white-space: nowrap; }
  body.hud-hidden { min-width: 0; display: block; padding: 0; }
  body.hud-hidden #header,
  body.hud-hidden #hierarchy,
  body.hud-hidden #details,
  body.hud-hidden #work,
  body.hud-hidden #map-toolbar,
  body.hud-hidden #pins { display: none; }
  button { font: inherit; color: inherit; background: transparent; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--highlight); outline-offset: -1px; }
  #legend span, #details .meta, #details .section, #details .fact-row .title, #hierarchy .section, #tree .group, #zoom, #details .chip, #stats, .pane-label {
    font-size: 10px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--muted);
  }
  #hierarchy, #details { ${chromeFrame} background: var(--chrome-surface); backdrop-filter: blur(14px); }
  ${headerCss}
  /* A short header gives way in this order: world counts, Search down to 200px, then the commit messages.
     Search's large shrink factor makes it absorb a shortage before the revision fields start to clip. */
  #header > #web-search { flex: 0 1000 280px; min-width: 200px; }
  #header > .header-actions { flex: none; }
  #header #stats, #header #zoom, #header .controls button { font-size: 12px; }
  #stats { display: contents; white-space: nowrap; }
  #stats .project-name { flex: none; color: var(--ink); }
  body[data-comparison] #stats .world-counts { display: none; }
  /* Zero width keeps the counts out of the header's demand: they fill only width nothing else wants, and leave
     whole rather than show a clipped fragment beside a long commit message. */
  #stats .world-counts { container-type: inline-size; flex: 1 1 0px; width: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 10px; letter-spacing: 0.06em; }
  @container (max-width: 150px) { .world-counts > span { display: none; } }
  .header-actions { display: flex; align-items: center; gap: 8px; }
  .header-actions details > summary { border-color: transparent; background: transparent; }
  .header-utilities { display: flex; align-items: center; gap: 4px; border-left: 1px solid var(--hairline); padding-left: 8px; }
  #hierarchy-toggle {
    border: 0;
    border-radius: var(--control-radius);
    background: transparent;
    padding: 7px 10px;
    color: var(--muted);
    font: inherit;
    cursor: pointer;
  }
  #hierarchy-toggle:hover { color: var(--ink); background: var(--hover); }
  ${controlIconCss}
  #theme { position: relative; }
  #theme summary { display: flex; align-items: center; gap: 7px; list-style: none; cursor: pointer; box-sizing: border-box; }
  #theme summary::-webkit-details-marker { display: none; }
  #theme .label { margin-left: auto; font-size: 11px; }
  #theme .theme-option { display: flex; align-items: center; gap: 8px; cursor: pointer; }
  #settings-menu #theme .theme-menu { background: var(--paper); top: 0; right: calc(100% + 8px); width: 160px; }
  #theme .theme-chevron { width: 6px; height: 6px; flex: none; margin-left: 3px; border-left: 1px solid currentColor; border-bottom: 1px solid currentColor; transform: rotate(45deg); }
  #help { position: relative; --popover-width: 640px; }
  #help summary { list-style: none; }
  #help summary::-webkit-details-marker { display: none; }
  #help .help-panel {
    padding: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    max-height: none;
  }
  #help .help-shortcuts { border-left: 1px solid var(--hairline); }
  #help section { padding: 10px 14px; }
  #help section + section { border-top: 1px solid var(--hairline); }
  #help p { margin: 0; line-height: 1.6; white-space: normal; }
  #help p + p { margin-top: 8px; }
  #help h2 { margin: 0 0 6px; color: var(--muted); font-size: 9px; font-weight: 400; letter-spacing: 0.12em; text-transform: uppercase; }
  #help dl { margin: 0; }
  #help dl > div { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 26px; }
  #help dt { color: var(--ink); }
  #help dd { margin: 0; display: flex; align-items: center; gap: 4px; color: var(--muted); white-space: nowrap; }
  #help kbd { display: inline-grid; place-items: center; min-width: 22px; height: 21px; padding: 0 5px; border: 1px solid var(--hairline); border-radius: var(--control-radius); background: var(--hover); color: var(--ink); font: inherit; font-size: 10px; }
  #header .anchored-popover { top: calc(100% + 22px); }
  @media (max-width: 1400px) { body:not([data-embed="backlog"]) #stats .world-counts { display: none; } }
  @media (max-width: 1180px) {
    body[data-embed="backlog"] #stats .world-counts { display: none; }
    body[data-embed="backlog"] .header-context:not(:has(#project-switcher, .header-home, #read-only)) > .time-machine { margin-left: 0; }
  }
  /* Up to this width the header has no spare room for a comparison being started or for compare words standing
     outside a short revision field, so Search folds to its 34px icon until the list closes. Opening Search itself
     unfolds it. */
  @media (max-width: 1320px) {
    #header > #web-search { transition: flex-basis var(--chrome-motion) var(--chrome-ease), min-width var(--chrome-motion) var(--chrome-ease); }
    #header:has(#revision[data-starting], .time-machine > .revision-compare:not([hidden])) > #web-search:not([data-open]) { flex-basis: 34px; min-width: 34px; overflow: hidden; }
  }
  @media (max-width: 1080px) {
    #header { gap: 12px; padding: 0 12px; }
    .header-context { gap: 10px; }
    /* The labelled buttons fold to their icons; each keeps its name in an aria-label. */
    #fit > span, #help > summary > span, #credits > summary > span { display: none; }
    /* Both short IDs must fit at 1000px, so Search may narrow to 120px here. */
    #header > #web-search { min-width: 120px; }
    #header:has(#revision[data-editing]) > #web-search:not([data-open]) { flex-basis: 34px; min-width: 34px; overflow: hidden; }
  }
  /* Below this width a pair's two short IDs fit only once Search folds to its icon as well. */
  @media (max-width: 1000px) {
    body[data-comparison] #header > #web-search:not([data-open]) { flex-basis: 34px; min-width: 34px; overflow: hidden; }
  }
  #hierarchy { position: absolute; top: 74px; bottom: 12px; min-width: 0; min-height: 0; z-index: 5; }
  #hierarchy {
    left: 12px;
    width: var(--hierarchy-column);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    transform: translateX(0);
    transition: transform var(--chrome-motion) var(--chrome-ease);
  }
  #hierarchy-title { display: flex; align-items: center; min-height: 44px; padding: 0 8px 0 14px; border-bottom: 1px solid var(--hairline); }
  #hierarchy-title .pane-label { flex: 1; white-space: nowrap; transition: opacity var(--chrome-motion) var(--chrome-ease); }
  #hierarchy-toggle { display: grid; flex: none; place-items: center; border: 1px solid var(--hairline); background: color-mix(in srgb, var(--paper) 35%, transparent); }
  #hierarchy-toggle .hierarchy-chevron { transition: transform var(--chrome-motion) var(--chrome-ease); }
  #hierarchy-content { flex: 1; min-height: 0; display: flex; flex-direction: column; opacity: 1; transition: opacity calc(var(--chrome-motion) * 0.6) var(--chrome-ease); }
  body.hierarchy-collapsed #hierarchy { transform: translateX(calc(-100% + 44px)); }
  body.hierarchy-collapsed #hierarchy-toggle .hierarchy-chevron { transform: rotate(180deg); }
  body.hierarchy-collapsed #hierarchy-title { border-bottom-color: transparent; }
  body.hierarchy-collapsed #hierarchy-title .pane-label { opacity: 0; }
  body.hierarchy-collapsed #hierarchy-content { opacity: 0; pointer-events: none; }
  #flows { padding: 14px 0 10px; }
  #flows:empty { display: none; }
  #hierarchy .section { margin: 0 14px 10px; padding: 0; width: calc(100% - 28px); }
  .tree-section { display: flex; align-items: center; gap: 4px; width: 100%; padding: 0 14px; border: 0; background: transparent; text-align: left; }
  #tree { flex: 1; overflow: auto; padding: 14px 0; }
  #tree .group { padding: 10px 14px 4px; }
  #tree .group:first-child { padding-top: 4px; }
  #tree .group.external { border-top: 1px solid var(--hairline); margin-top: 10px; padding-top: 14px; }
  .flow-tree .flow-row { gap: 4px; }
  #legend { border-top: 1px solid var(--ink); padding: 12px 16px; display: grid; gap: 4px; }
  #legend div { display: flex; gap: 16px; }
  #legend span { display: inline-flex; align-items: center; gap: 6px; }
  #legend .mark { color: var(--ink); letter-spacing: 0; }
  #map { position: fixed; inset: 0; z-index: 0; overflow: clip; }
  [data-theme="blueprint"] #header,
  [data-theme="blueprint"] #hierarchy,
  [data-theme="blueprint"] #details {
    border-color: color-mix(in srgb, var(--map-line) 34%, transparent);
    background: var(--chrome-surface);
    box-shadow: 0 0 20px color-mix(in srgb, var(--map-line) 7%, transparent), inset 0 0 18px color-mix(in srgb, var(--map-line) 3%, transparent);
  }
  #details .meta { margin: 0 0 6px; }
  #details h1 { font-size: 21px; font-weight: 600; line-height: 1.3; margin: 0 0 16px; overflow-wrap: anywhere; }
  #details h1 .glyph { margin: 0 8px -3px 0; }
  #details .description { margin: 0 0 10px; color: var(--muted); }
  #details .overview { margin: 0 0 10px; line-height: 1.65; }
  #hierarchy .section, #details .section { padding-bottom: 6px; border-bottom: 1px solid var(--hairline); }
  #details .section {
    margin: 26px 0 10px;
    font-size: 10px;
    font-weight: 400;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  #details .tree-section, #details .flow-tree .row { padding-left: 0; }
  #details ul { margin: 0; padding: 0; list-style: none; }
  #details li { margin: 0 0 6px; }
  #details .relationships li { margin: 0; }
  #details .criterion-check { color: var(--accent-text); display: inline-block; font-size: 16px; font-weight: 800; line-height: 1; vertical-align: -1px; }
  #details .tabs { margin: 0 0 8px; border: 1px solid var(--hairline); border-radius: var(--control-radius); overflow: hidden; }
  #details .tabs.controls button { flex: 1; border: 0; border-radius: 0; }
  #details .tabs.controls button + button { margin-left: 0; border-left: 1px solid var(--hairline); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  #details .chip { border: 1px solid var(--hairline); padding: 2px 8px; margin: 0; }
  .controls { display: flex; }
  .controls button {
    padding: 6px 14px;
    background: transparent;
    border: 1px solid var(--hairline);
    font-size: 10px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .controls button + button { margin-left: -1px; }
  .controls button.active { background: color-mix(in srgb, var(--ink) 85%, transparent); color: var(--paper); }
  #map-controls {
    align-items: stretch;
    border: 0;
    border-radius: var(--control-radius);
    box-shadow: inset 0 0 0 1px var(--hairline);
    overflow: hidden;
  }
  #map-controls button { display: flex; align-items: center; gap: 6px; border: 0; border-right: 1px solid var(--hairline); }
  #zoom { display: grid; min-width: 54px; place-items: center; padding: 0 8px; border-right: 1px solid var(--hairline); }
  #hierarchy-toggle, #details-close, #zoom-in, #zoom-out { width: 32px; height: 32px; padding: 0; }
  #zoom-in, #zoom-out { justify-content: center; font-size: 12px; line-height: 1.2; }
  .control-glyph { display: block; transform-origin: center; }
  /* A bar placed from the window sets --window-inset to the chrome inset it has to add. */
  body #work, body #map-toolbar, body #changes {
    left: calc(var(--hierarchy-inset) + var(--window-inset, 0px) + 24px);
    right: calc(var(--details-inset) + var(--window-inset, 0px) + 24px);
    max-width: calc(100% - var(--hierarchy-inset) - var(--details-inset) - 2 * var(--window-inset, 0px) - 48px);
    transition: left var(--chrome-motion) var(--chrome-ease), right var(--chrome-motion) var(--chrome-ease);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
    border: 0;
    background: transparent;
    text-align: left;
    padding: 5px 14px;
  }
  .row:hover { background: var(--hover); }
  .row.selected { background: var(--hover); box-shadow: inset 2px 0 color-mix(in srgb, var(--ink) 35%, transparent); }
  .row .branch { align-self: stretch; width: calc(var(--tree-step) - 4px); flex: none; position: relative; }
  /* Branches share the center of the 12 px disclosure column at every depth. */
  .row .branch::before { content: ''; position: absolute; top: -5px; bottom: -5px; left: 6px; border-left: 1px solid var(--hairline); }
  .row .branch.blank::before { display: none; }
  .row .branch.end::before { bottom: 50%; }
  .row .branch.current::after { content: ''; position: absolute; top: 50%; left: 6px; width: calc(var(--tree-step) - 9px); border-top: 1px solid var(--hairline); }
  .row .twist, .tree-section .twist { display: grid; place-items: center; position: relative; width: 12px; height: 18px; margin-right: 2px; flex: none; color: var(--muted); }
  .row .twist.toggle::before { content: ''; position: absolute; width: 24px; height: 24px; left: 50%; top: 50%; transform: translate(-50%, -50%); }
  .row .chevron, .tree-section .chevron { display: block; flex: none; width: 5px; height: 5px; border-right: 1px solid currentColor; border-bottom: 1px solid currentColor; transform: rotate(-45deg); }
  .row[aria-expanded="true"] .chevron, .tree-section[aria-expanded="true"] .chevron { transform: rotate(45deg); }
  /* Continue the final branch to leaf icons instead of reserving an empty arrow slot. */
  .row:not([aria-expanded]):has(.branch) .twist { display: none; }
  .row:not([aria-expanded]) .branch.current { width: calc(var(--tree-step) + 4px); }
  .row:not([aria-expanded]) .branch.current::after { width: calc(var(--tree-step) - 1px); }
  /* A flow checkbox is 4 px wider than an entity mark; keep their labels aligned. */
  .row.flow-row .branch.current { width: var(--tree-step); }
  .row.flow-row .branch.current::after { width: calc(var(--tree-step) - 5px); }
  .row .mark { display: grid; place-items: center; width: 8px; height: 12px; }
  .row .mark::before { content: ''; width: 7px; height: 7px; background: currentColor; }
  .row .kind-actor::before { border-radius: 50%; }
  .row .mark.with-glyph { width: 14px; height: 14px; }
  .row .mark.with-glyph::before { display: none; }
  .row .kind-container::before { height: 4px; border: 1px solid currentColor; background: transparent; transform: skewX(-25deg); }
  .row .kind-component::before { width: 4px; height: 4px; }
  .row .twist.toggle:hover, .tree-section .twist:hover { color: var(--accent-text); cursor: pointer; }
  .row .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .link { border: 0; background: transparent; padding: 0; text-align: left; }
  .link:hover { text-decoration: underline; text-underline-offset: 2px; }
  .mark { flex: none; }
  .ghost { opacity: 0.5; }
  @media (prefers-reduced-motion: reduce) {
    #hierarchy, #hierarchy-toggle .hierarchy-chevron, #hierarchy-content, #hierarchy-title .pane-label, #details, body.details-hidden #details, body #work, body #map-toolbar, #header > #web-search { transition: none; }
  }
${floatingBarCss}${chromeCss}${anchoredPopoverCss}${creditsCss}${motionCss}${revisionCss}${searchCss}${highlightCss}${sourceCss}${fileDiffCss}${taskDiffCss}${comparisonDetailsCss}${hierarchyComparisonCss}${comparisonControlCss}${backlogMarkCss}${workBadgeCss}${workDetailsCss}${flowRowCss}${mapCss}${pinsCss}${workCss}${tipCss}${projectEditorCss}
${emptyStateCss}
${addDialogCss}${editorCss}
${relationshipCardCss}${selectionDetailsCss}${writeFormCss}${writeViewCss}${factRowCss}${tagsFieldCss}${mapDebugCss}${detailsPanelCss}${tagFocusCss}${tagListCss}${mapViewCss}${c4FilterCss}${choiceFieldCss}${colorSwatchesCss}${iconPickerCss}${glyphCss}`

function legend(): string {
  return legendKinds.map(line => {
    const marks = line.map(kind => {
      return `<span><span class="mark">${kindGlyph(kind)}</span>${kindLabel(kind)}</span>`
    }).join('')
    return `<div>${marks}</div>`
  }).join('')
}

/** Pages without an explicit initial theme use the light palette until the browser resolves Auto. */
function themeCss(themes: readonly ThemeDefinition[]): string {
  const fallback = shownTheme(AUTO_THEME, themes, false)
  return [`:root { ${cssBlock(fallback)} color-scheme: ${fallback.scheme}; }`,
    ...themes.map(theme => `[data-theme="${theme.id}"] { ${cssBlock(theme)} color-scheme: ${theme.scheme}; }`)].join('\n')
}

function themeIcon(theme: ThemeDefinition): string {
  if (theme.id === 'blueprint') return blueprintIcon
  return theme.scheme === 'dark' ? moonIcon : sunIcon
}

/** The picker offers Auto and exactly the themes the project enables. */
function themeControl(themes: readonly ThemeDefinition[]): string {
  const option = (mode: string, icon: string, title: string) =>
    `<button class="anchored-option theme-option" type="button" data-theme-mode="${escaped(mode)}" aria-current="${String(mode === AUTO_THEME)}">${icon}<span>${escaped(title)}</span></button>`
  const options = [option(AUTO_THEME, autoIcon, 'Auto'), ...themes.map(theme => option(theme.id, themeIcon(theme), theme.title))].join('')
  return `<details id="theme" data-theme-mode="auto"><summary class="anchored-option" aria-label="Theme"><span>Theme</span><span class="label">Auto</span><span class="theme-chevron"></span></summary><div class="anchored-popover theme-menu">${options}</div></details>`
}

function helpControl(): string {
  const guide = '<div><section><h2>Reading the map</h2>'
    + '<p>Islands are systems, slabs are containers, and buildings are components. Round buildings are actors; pills are external systems. Hatched zones group components.</p>'
    + '<p>Solid means existing; dashed means draft. Arrows show relationships from source to target.</p></section>'
    + '<section><h2>Building sizes</h2>'
    + '<p><strong>Floors:</strong> source files, grouped into 1–5 floors.<br><strong>Height:</strong> lines of code.<br><strong>Width:</strong> files that depend on it.<br><strong>Depth:</strong> files it depends on.<br><strong>Patterns:</strong> file extensions.</p>'
    + '<p>Sizes are relative to the project. Shared floors use the largest measurements; lower floors widen to support those above.</p></section>'
    + '<section><h2>How Groma works</h2>'
    + '<p>Architecture lives in Markdown. Scans update code evidence; people and agents curate its meaning. Select a component → How it’s built to inspect its files.</p></section></div>'
  const key = (label: string) => `<kbd>${label}</kbd>`
  const sections: [string, [string, string][]][] = [
    ['Map', [
      ['Pan', 'Drag or scroll'],
      ['Zoom', `Pinch or ${key('Cmd/Ctrl')} + scroll`],
      ['Zoom in or out', `${key('+')} ${key('−')}`],
      ['Fit map', `${key('0')}`],
      ['Clear selection', key('Esc')],
    ]],
    ['Search', [
      ['Open search', `${key('/')} or ${key('Cmd/Ctrl')} ${key('K')}`],
      ['Preview result', `${key('↑')} ${key('↓')}`],
      ['Open result', key('Enter')],
      ['Cancel search', key('Esc')],
    ]],
    ['View', [['Tags', key('T')], ['Map only', key('F1')], ['Layers', key('F2')], ['Map debug', key('F3')]]],
    ['In layers', [['Orbit', 'Drag'], ['Pan', `${key('Shift')} + drag`]]],
  ]
  const body = sections.map(([title, rows]) => `<section><h2>${title}</h2><dl>`
    + rows.map(([action, shortcut]) => `<div><dt>${action}</dt><dd>${shortcut}</dd></div>`).join('')
    + '</dl></section>').join('')
  return `<details id="help"><summary class="chrome-button" aria-label="Help">${helpIcon}<span>Help</span></summary><div class="anchored-popover help-panel" role="region" aria-label="Help">${guide}<div class="help-shortcuts">${body}</div></div></details>`
}

/**
 * A page that embeds the map and draws its own frame opens it with `inset=<pixels>`: the chrome
 * stays that far inside every window edge while the map still fills the window.
 */
function chromeInset(url: URL | undefined): string {
  const inset = Number(url?.searchParams.get('inset'))
  return Number.isInteger(inset) && inset > 0 ? ` style="--chrome-inset:${inset}px"` : ''
}

function embedQuerySuffix(url: URL | undefined): string {
  const embed = url?.searchParams.get('embed')
  const theme = url?.searchParams.get('theme')
  const parts = [
    ...(embed ? [`embed=${encodeURIComponent(embed)}`] : []),
    ...(theme ? [`theme=${encodeURIComponent(theme)}`] : []),
  ]
  return parts.length === 0 ? '' : `?${parts.join('&')}`
}

function projectSwitcher(payload: WebBootPayload, url: URL | undefined): string {
  if (payload.delivery.kind !== 'live' || !payload.delivery.workspaceProjects?.length) return ''
  const suffix = embedQuerySuffix(url)
  const items = payload.delivery.workspaceProjects
  const active = items.find(item => item.active)
  const currentLabel = active?.title ?? 'All projects'
  const rows = items.map(item => {
    const domain = item.domainTitle ? `<span class="domain-tag">${escaped(item.domainTitle)}</span>` : ''
    if (!item.found) return `<span class="anchored-option"><span>${escaped(item.title)}</span>${domain}</span>`
    const current = item.active ? ' aria-current="page"' : ''
    return `<a class="anchored-option" href="${escaped(item.href)}${suffix}"${current}><span>${escaped(item.title)}</span>${domain}</a>`
  }).join('')
  return `<details id="project-switcher"><summary aria-label="Switch project"><span>${escaped(currentLabel)}</span><span class="switcher-chevron"></span></summary><div class="anchored-popover">${rows}</div></details>`
}

export function renderPage(payload: WebBootPayload, url?: URL): string {
  const json = JSON.stringify(payload).replace(/</g, '\\u003c')
  const writable = payload.delivery.kind === 'live' && !payload.delivery.readOnly
  const readOnly = payload.delivery.kind === 'live' && payload.delivery.readOnly
    ? '<span id="read-only" title="Run groma web again to restore the missing plugins.">Read-only: plugins missing</span>' : ''
  const suffix = embedQuerySuffix(url)
  const inBacklog = url?.searchParams.get('embed') === 'backlog'
  const theme = inBacklog ? readTheme(url, AUTO_THEME, payload.themes) : AUTO_THEME
  const themeAttr = theme === AUTO_THEME ? '' : ` data-theme="${escaped(theme)}"`
  const switcher = projectSwitcher(payload, url)
  const homeLabel = payload.delivery.kind === 'live' ? (payload.delivery.workspaceLabel ?? 'Projects') : 'Projects'
  const brand = payload.delivery.kind === 'live' && payload.delivery.workspaceUrl !== undefined && switcher === ''
    ? `<a class="header-home" href="${escaped(payload.delivery.workspaceUrl)}${suffix}" title="${escaped(homeLabel)}">${lockup}<span class="header-label">${escaped(homeLabel)}</span></a>` : lockup
  return `<!doctype html><html${themeAttr}><head><meta charset="utf-8"><title>${escaped(payload.project?.title ?? 'Groma')}</title>`
    + sharingMetadata(payload.project, payload.themes, url)
    + `<style>${style}${themeCss(payload.themes)}</style></head><body data-delivery="${payload.delivery.kind}"${inBacklog ? ' data-embed="backlog"' : ''}${chromeInset(url)}>`
    + `<header id="header"><div class="header-context">${brand}${switcher}<span id="stats"></span>${readOnly}${revisionControl(payload, { history: historyIcon, loader: revisionLoader })}</div>`
    + searchControl({ search: searchIcon, close: closeIcon })
    + `<div class="header-actions">${projectReviewControl}<div id="map-controls" class="controls" aria-label="Map controls"><button id="fit" aria-label="Fit map">${fitIcon}<span>Fit</span></button><button id="zoom-out" aria-label="Zoom out"><span class="control-glyph">−</span></button><span id="zoom" aria-live="polite"></span><button id="zoom-in" aria-label="Zoom in"><span class="control-glyph">+</span></button></div><div class="header-utilities">${settingsControl(themeControl(payload.themes))}${helpControl()}${creditsControl(infoIcon, lockup)}</div></div>`
    + '</header>'
    + `<nav id="hierarchy" aria-label="Hierarchy"><div id="hierarchy-title"><span class="pane-label">Hierarchy</span>${writable ? '<button id="add" type="button" aria-label="Add">+</button>' : ''}<button id="hierarchy-toggle" type="button" aria-controls="hierarchy-content">${hierarchyIcon}</button></div><div id="hierarchy-content"><div id="flows"></div><div id="tree"></div><div id="legend">${legend()}</div></div></nav>`
    + `<div id="map" role="tabpanel" aria-label="Architecture map"></div><div id="map-toolbar">${mapViewControl()}<div id="tag-control" role="group" aria-label="Tag focus" hidden></div></div>${c4FilterControl()}`
    + emptyState(payload)
    + `<div id="details-dock"><aside id="details" aria-label="Details"><div class="details-controls"><button id="details-expand" aria-label="Expand details" title="Expand details" aria-expanded="false">${expandIcon}${collapseIcon}</button><button id="details-close" aria-label="Close details">${closeIcon}</button></div><p class="meta"></p><h1></h1><nav class="controls tabs"></nav><div class="body"></div></aside></div>`
    + `<script type="application/json" id="world">${json}</script>`
    + '<script src="./render.js"></script>'
    + '</body></html>'
}
