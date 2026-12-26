import type { DraftAboutPart } from '../../../drafts/marks.ts'
import type { ArchitectureDraft, LinkedGromaProject, PartKind } from '../../../types.ts'
import { factRow } from '../atoms/fact-row.ts'
import { node, showIdOnHover } from '../atoms/text.ts'
import { miniature } from '../draft/miniature.ts'

/* The titled rows of a reading pane that lead to another record. */

/** The Groma project behind a system that is a project of its own. */
export function linkedProjectRow(linked: LinkedGromaProject): HTMLElement {
  const link = document.createElement('a')
  link.className = 'chrome-button'
  link.href = `${linked.href}${location.search ? `?theme=${new URLSearchParams(location.search).get('theme') ?? 'auto'}` : ''}`
  link.style.textDecoration = 'none'
  link.style.color = 'var(--ink)'
  link.textContent = `Switch to ${linked.title} (${linked.path})`
  return factRow('Groma project', [link])
}

/** The mounted project that an element of a combined map comes from. */
export function repositoryRow(projectKey: string, projectTitle: string, domainTitle?: string): HTMLElement {
  const link = document.createElement('a')
  link.className = 'link'
  link.href = `projects/${encodeURIComponent(projectKey)}/`
  link.textContent = domainTitle === undefined ? projectTitle : `${domainTitle} / ${projectTitle}`
  return factRow('Repository', [link])
}

function recordLink({ id, title }: { id: string; title: string }, onSelect: (id: string, additive: boolean) => void): HTMLElement {
  const link = node('button', title, 'link')
  link.type = 'button'
  showIdOnHover(link, id)
  link.addEventListener('click', () => onSelect(id, false))
  return link
}

/** The group a component is in, as a link that selects the group. */
export function groupRow(group: { id: string; title: string }, onSelect: (id: string, additive: boolean) => void): HTMLElement {
  return factRow('Group', [recordLink(group, onSelect)])
}

function draftLink({ id, title }: DraftAboutPart, onSelect: (id: string, additive: boolean) => void): HTMLElement {
  const link = recordLink({ id, title: `Open ${title}` }, onSelect)
  link.style.textDecoration = 'underline'
  return link
}

/** The draft that plans a connection or a flow, as a link that opens it. */
export function planRow(draftId: string | undefined, drafts: readonly ArchitectureDraft[], onSelect: (id: string, additive: boolean) => void): HTMLElement[] {
  return drafts.filter(({ id }) => id === draftId).map(draft => factRow('Draft', [draftLink(draft, onSelect)]))
}

/** Each draft that speaks about a part: the part as the map draws it for the draft, a link that opens the draft, and what it changes. */
export function draftRows(
  part: { kind: PartKind; external: boolean }, drafts: readonly DraftAboutPart[], onSelect: (id: string, additive: boolean) => void,
): HTMLElement[] {
  return drafts.map(draft => factRow('Draft', [
    miniature({ ...part, mark: draft.mark }), draftLink(draft, onSelect),
    ...(draft.change === undefined ? [] : [node('span', draft.change, 'note')]),
  ]))
}
