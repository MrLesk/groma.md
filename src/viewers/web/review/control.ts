import type { ArchitectureGraph } from '../../../types.ts'
import type { WebDataSource } from '../data.ts'
import { chromeButton } from '../atoms/button.ts'
import { linkIssueCount, linkReviewCss, paintLinkIssues } from './links.ts'
import { openLinkRepair } from './repair.ts'
import { createSettingsDialog } from '../atoms/settings-dialog.ts'
import { createDuplicatesControl } from '../duplicates/control.ts'

export const projectReviewControl = '<button id="duplicates-toggle" class="chrome-button" type="button" aria-label="Project review" title="Project review" aria-haspopup="dialog" aria-expanded="false" aria-controls="project-review"><svg class="control-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg></button>'

export const projectReviewCss = `
  #duplicates-toggle { width: 32px; height: 32px; padding: 0; justify-content: center; color: var(--muted); position: relative; }
  #duplicates-toggle[data-findings="true"]::after { content: ''; position: absolute; top: 3px; right: 3px; width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
  #duplicates-toggle[data-links]::after {
    content: attr(data-links); position: absolute; top: -4px; right: -4px; box-sizing: border-box;
    background: var(--highlight); color: var(--paper); border-radius: 9px;
    min-width: 16px; height: 16px; padding: 0 4px; font-size: 10px; font-weight: 700; line-height: 16px;
  }
  #project-review h2 { font-size: 13px; margin: 0; }
  #review-pages { display: flex; gap: 6px; flex-wrap: wrap; }
  #review-pages [aria-pressed=true] { color: var(--ink); background: var(--hover); border-color: var(--highlight); }
  ${linkReviewCss}
`

interface Options {
  world(): ArchitectureGraph
  revision(): string | undefined
  data: Pick<WebDataSource, 'readSource' | 'edit' | 'remove'>
  navigate(owner: string, file?: string, line?: number): void
}

/** Project review owns findings; plugin configuration lives in Settings. */
export function createProjectReview(options: Options) {
  const toggle = document.getElementById('duplicates-toggle')!
  const popup = createSettingsDialog('project-review', 'Project review',
    '<nav id="review-pages" aria-label="Review"></nav>'
    + '<section id="link-issues" aria-label="Broken links" hidden></section>'
    + '<section id="duplicates-panel" aria-labelledby="duplicates-title" hidden></section>',
    { onClose: () => duplicates.hide() })
  const pages = popup.dialog.querySelector<HTMLElement>('#review-pages')!
  const links = popup.dialog.querySelector<HTMLElement>('#link-issues')!
  const duplicates = createDuplicatesControl({
    world: options.world, revision: options.revision, navigate: options.navigate, readSource: options.data.readSource,
    host: popup.dialog.querySelector<HTMLElement>('#duplicates-panel')!, close: popup.close,
  })
  const linkButton = chromeButton('Broken links')
  const duplicateButton = chromeButton('Duplicates')
  pages.append(linkButton, duplicateButton)
  const { edit, remove } = options.data

  function paintIndicator() {
    const world = options.world()
    const issues = linkIssueCount(world)
    const groups = world.findings?.length ?? 0
    const label = ['Project review']
    if (issues) label.push(`${issues} broken ${issues === 1 ? 'link' : 'links'}`)
    if (groups) label.push(`${groups} duplicate ${groups === 1 ? 'group' : 'groups'}`)
    toggle.dataset.findings = String(groups > 0)
    if (issues) toggle.dataset.links = String(issues)
    else delete toggle.dataset.links
    toggle.title = label.join(' · ')
    toggle.setAttribute('aria-label', toggle.title)
    linkButton.textContent = `Broken links · ${issues}`
    duplicateButton.textContent = `Duplicates · ${groups}`
  }

  function showLinks() {
    duplicates.hide()
    links.hidden = false
    linkButton.setAttribute('aria-pressed', 'true')
    duplicateButton.setAttribute('aria-pressed', 'false')
    const world = options.world()
    paintLinkIssues(links, world, edit && remove && options.revision() === undefined
      ? (row, removeLink) => openLinkRepair(world, row, removeLink, { edit, remove })
      : undefined)
  }

  function showDuplicates() {
    links.hidden = true
    linkButton.setAttribute('aria-pressed', 'false')
    duplicateButton.setAttribute('aria-pressed', 'true')
    duplicates.show()
  }

  linkButton.addEventListener('click', showLinks)
  duplicateButton.addEventListener('click', showDuplicates)
  toggle.addEventListener('click', () => {
    pages.hidden = linkIssueCount(options.world()) === 0
    if (pages.hidden) showDuplicates()
    else showLinks()
    popup.open(toggle)
  })
  paintIndicator()
  return {
    refresh() {
      paintIndicator()
      duplicates.refresh()
      if (!popup.dialog.open) return
      if (linkIssueCount(options.world())) pages.hidden = false
      if (!links.hidden) showLinks()
    },
  }
}
