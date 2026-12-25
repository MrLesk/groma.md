import { node } from '../atoms/text.ts'
import { replaceTreeChildren, sidebarBranches, treeRow } from '../organisms/sidebar-row.ts'
import { miniature } from './miniature.ts'
import { flattened, type TreePart } from './parts-tree.ts'

/** More rows than this do not fit beside the map, so the containers of a bigger draft start closed. */
const FITS = 20

/** What a person opened that starts closed, and closed that starts open. */
export type Toggled = Set<string>

export function toggle(toggled: Toggled, id: string): void {
  if (!toggled.delete(id)) toggled.add(id)
}

/** How far the draft is at a part. A closed surface of a draft that nobody approved yet says how many parts it holds. */
function rowEnd({ built, inside, progress }: TreePart, isOpen: boolean): HTMLElement[] {
  if (progress !== undefined) {
    const { discovered, asked } = progress
    return [node('span', `${discovered} of ${asked}`, discovered > 0 ? 'row-end begun' : 'row-end')]
  }
  if (inside.length === 0) return built ? [node('span', 'Discovered', 'row-end begun')] : []
  return isOpen ? [] : [node('span', String(flattened(inside).length), 'row-end')]
}

function partRow(part: TreePart, isOpen: boolean, onToggle: () => void, onSelect: (id: string) => void): HTMLElement {
  const row = treeRow(part.id, part.title, miniature(part), part.inside.length === 0 ? undefined : { expanded: isOpen, toggle: onToggle })
  row.dataset.id = part.id
  row.classList.toggle('goes', part.mark === 'goes')
  if (part.change !== undefined) row.querySelector('.name')!.append(node('span', part.change, 'note'))
  row.append(...rowEnd(part, isOpen))
  row.addEventListener('click', () => onSelect(part.id))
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
  .draft-tree .miniature { width: 20px; height: 17px; }
  .draft-tree .name { flex: 1; }
  .draft-tree .name .note { display: block; white-space: normal; }
  .draft-tree .goes .name { text-decoration: line-through; }
  .draft-tree .row-end { flex: none; color: var(--muted); font-size: 11px; white-space: nowrap; }
  .draft-tree .row-end.begun { color: var(--ink); }
`
