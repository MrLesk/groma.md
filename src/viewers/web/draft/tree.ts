import { node, showIdOnHover } from '../atoms/text.ts'
import { disclosureChevron, replaceTreeChildren, sidebarBranches } from '../organisms/sidebar-row.ts'
import { miniature } from './miniature.ts'
import { flattened, type TreePart } from './parts-tree.ts'

/** More rows than this do not fit beside the map, so the containers of a bigger draft start closed. */
const FITS = 20

/** What a person opened that starts closed, and closed that starts open. */
export type Toggled = Set<string>

export function toggle(toggled: Toggled, id: string): void {
  if (!toggled.delete(id)) toggled.add(id)
}

function rowEnd({ built, external, kind, inside, progress }: TreePart, isOpen: boolean): HTMLElement[] {
  if (progress !== undefined) {
    const { discovered, asked } = progress
    return [node('span', `${discovered} of ${asked} linked`, discovered > 0 ? 'row-end begun' : 'row-end')]
  }
  if (inside.length > 0) return isOpen ? [] : [node('span', String(flattened(inside).length), 'row-end')]
  if (!built) return []
  return [node('span', external || kind === 'actor' ? 'Accepted' : 'Discovered', 'row-end begun')]
}

function disclosure(part: TreePart, expanded: boolean, toggle: () => void): HTMLButtonElement {
  const button = node('button', '', 'twist toggle')
  button.type = 'button'
  button.dataset.id = part.id
  button.setAttribute('aria-expanded', String(expanded))
  button.setAttribute('aria-label', `${expanded ? 'Collapse' : 'Expand'} ${part.title}`)
  button.append(disclosureChevron())
  button.addEventListener('click', toggle)
  button.addEventListener('keydown', event => {
    if (event.key !== (expanded ? 'ArrowLeft' : 'ArrowRight')) return
    event.preventDefault()
    toggle()
  })
  return button
}

const actions = { drafted: 'New', approved: 'New', changes: 'Change', goes: 'Remove' }

function partRow(part: TreePart, isOpen: boolean, onToggle: () => void, onSelect: (id: string) => void): HTMLElement {
  const row = node('div', '', 'row')
  if (part.inside.length) row.append(disclosure(part, isOpen, onToggle))
  const open = node('button', '', 'open-part')
  open.type = 'button'
  showIdOnHover(open, part.id)
  const name = node('span', '', 'name')
  if (part.mark !== undefined) name.append(node('span', actions[part.mark], 'action'), ' ')
  name.append(part.mark === 'goes' ? node('s', part.title) : part.title)
  if (part.note !== undefined) name.append(node('span', part.note, 'note'))
  open.append(miniature(part), name, ...rowEnd(part, isOpen))
  open.addEventListener('click', () => onSelect(part.id))
  row.append(open)
  return row
}

/** The parts of a draft as rows of a tree. A click selects the part on the map. */
export function paintDraftTree(host: HTMLElement, parts: readonly TreePart[], toggled: Toggled, onSelect: (id: string) => void): void {
  const isBig = flattened(parts).length > FITS
  /** `branches` says for each surface around the siblings whether more follows below it. The outermost rows have no line. */
  const rowsOf = (siblings: readonly TreePart[], branches?: readonly boolean[]): HTMLElement[] => siblings.flatMap((part, index) => {
    const startsOpen = !(isBig && part.kind === 'container')
    const isOpen = part.inside.length > 0 && startsOpen !== toggled.has(part.id)
    const row = partRow(part, isOpen, () => {
      toggle(toggled, part.id)
      paintDraftTree(host, parts, toggled, onSelect)
    }, onSelect)
    const ownBranches = branches === undefined ? [] : [...branches, index < siblings.length - 1]
    row.prepend(...sidebarBranches(ownBranches))
    return isOpen ? [row, ...rowsOf(part.inside, ownBranches)] : [row]
  })
  replaceTreeChildren(host, ...rowsOf(parts))
}

export const draftTreeCss = `
  .draft-tree { margin-bottom: 18px; }
  .draft-tree .row { gap: 6px; padding: 5px 6px 5px 0; border-radius: 4px; }
  .draft-tree .row .twist.toggle { display: grid; width: 24px; height: 24px; margin: 0; padding: 0; border: 0; background: transparent; }
  .draft-tree .toggle[aria-expanded="true"] .chevron { transform: rotate(45deg); }
  .draft-tree .open-part { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0; border: 0; background: transparent; text-align: left; }
  .draft-tree .action { font-size: 11px; color: var(--muted); }
  .draft-tree .miniature { width: 20px; height: 17px; }
  .draft-tree .row .name { flex: 1; white-space: normal; overflow-wrap: anywhere; }
  .draft-tree .name .note { display: block; white-space: normal; }
  .draft-tree .row-end { flex: none; color: var(--muted); font-size: 11px; white-space: nowrap; }
  .draft-tree .row-end.begun { color: var(--ink); }
`
