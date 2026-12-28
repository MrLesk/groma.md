import type { ArchitectureGraph, StaleRelationship } from '../../../types.ts'
import { chromeButton } from '../atoms/button.ts'
import { node } from '../atoms/text.ts'

export const linkReviewCss = `
  #link-issues { overflow-y: auto; padding-right: 8px; }
  .link-issue { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; padding: 14px 0; border-top: 1px solid var(--hairline); }
  .link-issue > div:first-child { flex: 1 1 420px; min-width: 0; display: grid; gap: 6px; }
  .link-issue h3 { margin: 0 0 3px; font-size: 13px; overflow-wrap: anywhere; }
  .link-issue p { display: grid; grid-template-columns: 36px minmax(0, max-content) auto; align-items: baseline; margin: 0; gap: 6px; }
  .link-issue span { color: var(--muted); font-size: 11px; }
  .link-issue code, .link-repair code { font: 12px/1.5 ui-monospace, monospace; overflow-wrap: anywhere; }
  .link-issue .link-warning { color: var(--highlight-text); }
  .link-actions { display: flex; gap: 6px; }
  @media (max-width: 440px) {
    .link-issue p { grid-template-columns: 32px minmax(0, 1fr); gap: 2px 6px; }
    .link-issue .link-warning { grid-column: 2; }
    #review-pages button { padding: 4px 6px; font-size: 11px; }
  }
  .link-repair :is(strong, code) { min-width: 0; overflow-wrap: anywhere; }
`

export function linkIssueCount(world: ArchitectureGraph): number {
  return (world.staleRelationships?.length ?? 0) + (world.unresolvedFlowSteps?.length ?? 0)
}

function endpoint(label: string, path: string, issue?: StaleRelationship['sourceIssue']) {
  const line = node('p')
  line.append(node('span', label), node('code', path))
  if (issue) line.append(node('span', issue === 'missing' ? 'Missing file' : 'No owner', 'link-warning'))
  return line
}

export function paintLinkIssues(
  panel: HTMLElement,
  world: ArchitectureGraph,
  open?: (row: StaleRelationship, remove: boolean) => void,
) {
  const rows = document.createDocumentFragment()
  for (const row of world.staleRelationships ?? []) {
    const article = node('article', '', 'link-issue')
    const summary = node('div')
    if (row.projectTitle) summary.append(node('span', row.projectTitle))
    summary.append(node('h3', row.description), endpoint('From', row.source, row.sourceIssue), endpoint('To', row.target, row.targetIssue))
    article.append(summary)
    if (open) {
      const actions = node('div', '', 'link-actions')
      const replace = chromeButton('Replace')
      const remove = chromeButton('Remove')
      replace.addEventListener('click', () => open(row, false))
      remove.addEventListener('click', () => open(row, true))
      actions.append(replace, remove)
      article.append(actions)
    }
    rows.append(article)
  }
  for (const { flow, source, target } of world.unresolvedFlowSteps ?? []) {
    const article = node('article', '', 'link-issue')
    const summary = node('div')
    summary.append(node('h3', `Flow · ${flow}`), node('code', `${source} → ${target}`),
      node('span', 'Restore the relationship or update the flow with groma edit.', 'link-warning'))
    article.append(summary)
    rows.append(article)
  }
  if (!rows.childElementCount) rows.append(node('p', 'No broken links.'))
  panel.replaceChildren(rows)
}
