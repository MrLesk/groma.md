import type { IconName } from '../../../icons.ts'
import type { C4Kind } from '../../../types.ts'
import { glyphElement } from '../icons/glyph-element.ts'
import { showIdOnHover } from '../atoms/text.ts'
import { animateDisclosure } from '../chrome/motion.ts'

export function disclosureChevron(): HTMLSpanElement {
  const chevron = document.createElement('span')
  chevron.className = 'chevron'
  chevron.setAttribute('aria-hidden', 'true')
  return chevron
}

/** Keep fold animations across a tree repaint without animating newly added rows. */
export function replaceTreeChildren(host: HTMLElement, ...children: HTMLElement[]): void {
  const selector = '[data-id][aria-expanded]'
  const focused = host.querySelector<HTMLElement>(`${selector}:focus`)?.dataset.id
  const previous = new Map([...host.querySelectorAll<HTMLElement>(selector)]
    .map(row => [row.dataset.id, row.getAttribute('aria-expanded')]))
  host.replaceChildren(...children)
  for (const row of host.querySelectorAll<HTMLElement>(selector)) {
    if (row.dataset.id === focused) row.focus({ preventScroll: true })
    const before = previous.get(row.dataset.id)
    const after = row.getAttribute('aria-expanded')
    if (before !== undefined && before !== after) {
      animateDisclosure(row.querySelector<HTMLElement>('.chevron')!, after === 'true')
    }
  }
}

/** Each column records whether another sibling follows at that depth. */
export function sidebarBranches(followingSiblings: readonly boolean[]): HTMLSpanElement[] {
  return followingSiblings.map((follows, index) => {
    const branch = document.createElement('span')
    const current = index === followingSiblings.length - 1
    branch.className = `branch${current ? ' current' : ''}${follows ? '' : current ? ' end' : ' blank'}`
    branch.setAttribute('aria-hidden', 'true')
    return branch
  })
}

/** The columns of every tree row: the twist that folds it, its mark and its name. It shows its record's id on hover. */
export function treeRow(id: string, title: string, mark: Element, fold?: { expanded: boolean; toggle(): void }): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'row'
  showIdOnHover(button, id)
  if (fold) button.setAttribute('aria-expanded', String(fold.expanded))

  const twist = document.createElement('span')
  twist.className = 'twist'
  twist.setAttribute('aria-hidden', 'true')
  if (fold) {
    twist.classList.add('toggle')
    twist.append(disclosureChevron())
    twist.addEventListener('click', event => {
      event.stopPropagation()
      fold.toggle()
    })
  }

  const name = document.createElement('span')
  name.className = 'name'
  name.textContent = title
  button.append(twist, mark, name)
  return button
}

/** The row of an element in the actor groups and the software tree. */
export function sidebarRow(
  id: string,
  title: string,
  kind: C4Kind,
  fold?: { expanded: boolean; count: number; toggle(): void },
  icon?: IconName,
): HTMLButtonElement {
  const mark = document.createElement('span')
  mark.className = `mark kind-${kind}`
  mark.setAttribute('aria-hidden', 'true')
  // An element with an icon shows its glyph where the others show their kind's mark.
  if (icon !== undefined) {
    mark.classList.add('with-glyph')
    mark.append(glyphElement(icon, 14))
  }
  return treeRow(id, fold ? `${title} (${fold.count})` : title, mark, fold)
}
