import { isDrawnId } from '../../../drafts/edit.ts'
import { draftState } from '../../../drafts/progress.ts'
import type { AnnotatedArchitectureModel, ArchitectureDraft } from '../../../types.ts'
import { menuButton } from '../atoms/floating-bar.ts'
import { bindPopover } from '../atoms/popover.ts'
import { node, showIdOnHover } from '../atoms/text.ts'
import { draftMiniature } from './miniature.ts'

type Elements = AnnotatedArchitectureModel['elements']

function draftOption(draft: ArchitectureDraft, elements: Elements, isCurrent: boolean): HTMLButtonElement {
  const option = node('button', '', 'anchored-option draft-option')
  option.type = 'button'
  option.setAttribute('aria-current', String(isCurrent))
  showIdOnHover(option, draft.id)
  option.append(draftMiniature(draft, elements), node('span', draft.title, 'title'), node('span', draftState(draft, elements), 'state'))
  return option
}

interface DraftListActions {
  open(id: string): void
  /** Begins to draw: in a draft, or in a new one. */
  draw(draft?: ArchitectureDraft): void
}

/** The Drafts bar beside the view switch and the list it opens. The bar is there while the map has drafts or can be drawn on. */
export function bindDraftList(host: HTMLElement, { open, draw }: DraftListActions) {
  const button = menuButton('Drafts', '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" stroke-dasharray="3 2.4"/>')
  const count = node('span', '', 'count')
  button.append(count)
  const drawButton = menuButton('New draft', '<path d="m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z"/>')
  drawButton.removeAttribute('aria-expanded')
  drawButton.className = 'menu-button draw'
  const bar = node('div', '', 'floating-map-bar menu-bar')
  bar.append(button, drawButton)
  const list = node('div', '', 'anchored-popover animated map-menu')
  list.id = 'draft-list'
  list.hidden = true
  button.setAttribute('aria-controls', list.id)
  host.append(bar, list)

  let isOpen = false
  let elements: Elements = []
  let saved: ArchitectureDraft[] = []
  /** The draft whose pane is open. */
  let current: ArchitectureDraft | undefined
  let canDraw = false

  function paintOptions(): void {
    if (!isOpen) return
    const options = saved.map(draft => {
      const option = draftOption(draft, elements, draft === current)
      option.addEventListener('click', () => {
        close()
        button.focus()
        open(draft.id)
      })
      return option
    })
    list.replaceChildren(...options, ...canDraw ? [newDraftOption()] : [])
  }

  function newDraftOption(): HTMLButtonElement {
    const option = node('button', 'New draft', 'anchored-option new-draft')
    option.type = 'button'
    option.addEventListener('click', () => {
      close()
      draw()
    })
    return option
  }

  function setOpen(next: boolean): void {
    isOpen = next
    list.hidden = !next
    button.setAttribute('aria-expanded', String(next))
    paintOptions()
  }
  const close = (): void => setOpen(false)

  button.addEventListener('click', () => setOpen(!isOpen))
  drawButton.addEventListener('click', () => {
    close()
    draw(current)
  })
  bindPopover(host, { dismiss: close })
  host.addEventListener('focusout', event => {
    if (event.relatedTarget instanceof Node && !host.contains(event.relatedTarget)) close()
  })
  // Caught before the map gets it: there Escape would also close the open draft.
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !isOpen) return
    event.preventDefault()
    event.stopImmediatePropagation()
    close()
    button.focus()
  }, true)

  return {
    close,
    /** `opened` is the draft whose pane is open. Draw goes on with that one. */
    paint(next: AnnotatedArchitectureModel, opened: ArchitectureDraft | undefined, isDrawable: boolean): void {
      elements = next.elements
      current = opened
      canDraw = isDrawable
      saved = next.drafts.filter(draft => !isDrawnId(draft.id))
      button.hidden = saved.length === 0
      const label = opened === undefined ? 'New draft' : 'Edit draft'
      drawButton.querySelector('span')!.textContent = label
      drawButton.title = label
      drawButton.hidden = !isDrawable
      // A page that Groma cannot read has to be repaired in its text first.
      drawButton.disabled = opened?.problem !== undefined
      host.hidden = button.hidden && drawButton.hidden
      count.textContent = String(saved.length)
      paintOptions()
    },
  }
}

export const draftListCss = `
  #draft-control { flex: none; }
  #draft-control .count {
    min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px;
    background: color-mix(in srgb, var(--ink) 14%, transparent); font-size: 10px; line-height: 18px; text-align: center;
  }
  /* Draw opens no menu. */
  #draft-control .draw::after { display: none; }
  #draft-control .draw:disabled { opacity: .4; cursor: default; }
  #draft-control .menu-button:not([hidden]) + .draw { position: relative; margin-left: 7px; }
  #draft-control .menu-button:not([hidden]) + .draw::before { content: ''; position: absolute; left: -7px; width: 1px; height: 18px; background: var(--hairline); }
  #draft-control .menu-button[hidden] { display: none; }
  #draft-list .new-draft { padding-left: 46px; border-top: 1px solid var(--hairline); }
  .draft-option { display: grid; grid-template-columns: 26px 1fr; gap: 1px 10px; align-items: center; }
  .draft-option .miniature { grid-row: span 2; }
  .draft-option .title { color: var(--ink); }
  .draft-option[aria-current="true"] .title { color: inherit; }
  .draft-option .state { color: var(--muted); font-size: 10px; letter-spacing: .04em; }
  /* #map-toolbar is the container. The list opens under its button where there is room, else it spans the toolbar. */
  @container (min-width: 600px) {
    #draft-control { position: relative; }
    #draft-list { left: 0; right: auto; width: 340px; }
  }
  /* Where the view switch shows icons only, so does this button. */
  @container (max-width: 520px) {
    #draft-control .menu-button > span:not(.count) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  }
`
