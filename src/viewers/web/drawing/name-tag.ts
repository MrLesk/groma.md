import type { Point } from '../../../types.ts'
import { node } from '../atoms/text.ts'

/** Pixels between the top of the field and the point it names. */
const ABOVE = 52
/** The field with a margin. */
const WIDTH = 222
/** The room that a thing on the map needs while it is named: for the field, the toolbar above and the drawing bar below. */
export const NAMING_ROOM = { left: 60, top: 120, right: WIDTH, bottom: 130 }

interface Question {
  /** What the thing is called so far, or what to say about it. */
  placeholder: string
  /** Where it is in the map pane now, while the map shows it. */
  at(): Point | undefined
  /** Gets what the person wrote. An empty field changes nothing. */
  answer(text: string): void
}

/** A small field on the map itself, beside the thing that wants a name. */
export function createNameTag(host: HTMLElement) {
  const tag = node('form')
  tag.id = 'name-tag'
  tag.hidden = true
  const field = node('input')
  tag.append(field)
  host.append(tag)
  let question: Question | undefined

  function follow(): void {
    const at = question?.at()
    if (at === undefined) return
    const x = Math.max(0, Math.min(at.x, host.clientWidth - WIDTH))
    tag.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(0, at.y - ABOVE))}px)`
  }

  function close(): void {
    question = undefined
    tag.hidden = true
  }

  function answer(): void {
    const { answer: give } = question ?? {}
    const text = field.value.trim()
    close()
    if (text !== '') give?.(text)
  }

  tag.addEventListener('submit', event => {
    event.preventDefault()
    answer()
  })
  field.addEventListener('blur', () => { if (question !== undefined) answer() })
  // A tap ends with a mouse press that the browser makes up. It has no pointer of its own, and it would take the focus
  // from a field that the same tap opened.
  let isPressed = false
  document.addEventListener('pointerdown', () => { isPressed = true }, true)
  document.addEventListener('mousedown', event => { if (!isPressed && question !== undefined) event.preventDefault() }, true)

  return {
    get isOpen(): boolean { return question !== undefined },
    ask(next: Question): void {
      question = next
      isPressed = false
      tag.hidden = false
      field.value = ''
      field.placeholder = next.placeholder
      field.setAttribute('aria-label', next.placeholder)
      follow()
      field.focus({ preventScroll: true })
    },
    /** Stays beside its thing while the map moves. */
    follow,
    /** Leaves the thing as it is. */
    close,
  }
}

export const nameTagCss = `
  #name-tag { position: absolute; z-index: 8; left: 0; top: 0; animation: name-tag-in 160ms var(--chrome-ease); }
  #name-tag[hidden] { display: none; }
  @keyframes name-tag-in { from { opacity: 0; } }
  #name-tag input {
    width: 210px; height: 38px; padding: 0 12px; border: 1px solid var(--ink); border-radius: 8px;
    outline: 3px solid color-mix(in srgb, var(--ink) 16%, transparent); background: var(--paper); color: var(--ink); font: inherit; font-size: 13px;
  }
  @media (prefers-reduced-motion: reduce) { #name-tag { animation: none; } }
`
