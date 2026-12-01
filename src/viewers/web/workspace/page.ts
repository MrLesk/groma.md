import lockup from '../atoms/lockup.svg' with { type: 'text' }

import { chromeCss, chromeFrame, controlIconCss, graphPaper, headerCss, historyIcon } from '../atoms/chrome.ts'
import { escaped } from '../atoms/escape.ts'
import { fontCss } from '../atoms/fonts/index.ts'
import { anchoredPopoverCss } from '../atoms/popover.ts'
import { bundledThemesCss, savedThemeScript, webFontFamily } from '../atoms/theme.ts'
import { revisionCss, revisionProjectControl, revisionProjectsCss } from '../revision/view.ts'
import { REVISIONS_REQUEST } from '../url.ts'

/** One project as the multi-project view lists it. */
export interface ProjectRow {
  /** The title from the project's project.md, or its folder's name while it has none. */
  title: string
  description?: string
  /** The project's folder as the workspace file writes it. */
  path: string
  /** The address of the project's own page. */
  href: string
  /** False when the folder does not exist. The row then says so and opens nothing. */
  found: boolean
}

/** The view belongs to no project, so it uses the bundled themes, like setup. */
const style = `
  ${fontCss}
  ${bundledThemesCss}
  *, *::before, *::after { box-sizing: border-box; }
  html { min-height: 100%; background: var(--paper); }
  body {
    margin: 0; min-height: 100dvh; position: relative; color: var(--ink);
    ${graphPaper}
    font-family: ${webFontFamily}; font-size: 12px; line-height: 1.5;
  }
  ${headerCss}
  ${controlIconCss}
  main { width: min(720px, calc(100% - 24px)); margin: 0 auto; padding: 96px 0 48px; }
  .projects { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
  .project {
    display: grid; gap: 4px; padding: 16px 18px; ${chromeFrame}
    background: var(--chrome-surface); backdrop-filter: blur(14px); color: var(--ink); text-decoration: none;
    transition: border-color var(--chrome-motion) var(--chrome-ease), transform var(--chrome-motion) var(--chrome-ease);
  }
  a.project:hover, a.project:focus-visible { border-color: var(--highlight); outline: 0; transform: translateY(-1px); }
  .project-title { font-size: 14px; overflow-wrap: anywhere; }
  .project-description { color: var(--muted); overflow-wrap: anywhere; }
  .project-path { color: var(--muted); font-size: 11px; overflow-wrap: anywhere; }
  .project-missing { color: var(--diff-removed); }
  @media (prefers-reduced-motion: reduce) { .project { transition: none; } a.project:hover, a.project:focus-visible { transform: none; } }
  ${chromeCss}${anchoredPopoverCss}${revisionCss}${revisionProjectsCss}
`

/** The revision field's list closes on Escape and on a press outside it, like every list in the header. */
const script = `
  ${savedThemeScript}
  const revisionField = document.querySelector('details.time-machine');
  document.addEventListener('pointerdown', event => { if (!revisionField.contains(event.target)) revisionField.open = false; });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') revisionField.open = false; });
`

function renderProjectRow(project: ProjectRow): string {
  const description = project.description === undefined ? '' : `<span class="project-description">${escaped(project.description)}</span>`
  const title = `<span class="project-title">${escaped(project.title)}</span>`
  const path = `<span class="project-path">${escaped(project.path)}</span>`
  if (!project.found) return `<li><div class="project">${title}<span class="project-path project-missing">Folder not found: ${escaped(project.path)}</span></div></li>`
  return `<li><a class="project" href="${escaped(project.href)}">${title}${description}${path}</a></li>`
}

/**
 * The multi-project view: the projects of a workspace as they are now, each a link to its own map. It reads and links
 * only. History belongs to one project, so the revision field first asks for the project.
 */
export function renderWorkspacePage(projects: readonly ProjectRow[]): string {
  const withHistory = projects.filter(project => project.found)
    .map(project => ({ title: project.title, path: project.path, href: `${project.href}?${REVISIONS_REQUEST}` }))
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + `<title>Projects</title><style>${style}</style></head><body>`
    + `<header id="header"><div class="header-context">${lockup}<span class="header-label">Projects</span>${revisionProjectControl(withHistory, historyIcon)}</div></header>`
    + `<main><ul class="projects">${projects.map(renderProjectRow).join('')}</ul></main>`
    + `<script>${script}</script></body></html>`
}
