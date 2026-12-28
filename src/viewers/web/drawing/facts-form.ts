import { oneLine } from '../../../naming.ts'
import { chromeButton } from '../atoms/button.ts'
import { node } from '../atoms/text.ts'

/** One fact about what a person draws, as a field. */
export interface Fact {
  name: string
  label: string
  value: string
  /** A sentence gets a high field and stays one line. A text also keeps its line breaks. Without a size it is a few words. */
  size?: 'sentence' | 'text'
  /** Names the field offers. Another one can be written too. */
  known?: readonly string[]
  /** Takes what the person wrote, once they leave the field. */
  change(text: string): void
}

type Control = HTMLInputElement | HTMLTextAreaElement

function fieldOf({ name, label, size, known }: Fact): { row: HTMLElement; control: Control } {
  const row = node('label', label)
  const control = node(size === undefined ? 'input' : 'textarea')
  control.name = name
  row.append(control)
  if (known !== undefined) {
    const list = node('datalist')
    list.id = `draw-${name}-names`
    list.append(...known.map(title => Object.assign(node('option'), { value: title })))
    control.setAttribute('list', list.id)
    row.append(list)
  }
  return { row, control }
}

/**
 * The facts of one thing on the map. A field is no write: what it says becomes a step of the drawing, which undo takes
 * back and only Save stores.
 */
export function createFactsForm() {
  const form = node('form', '', 'write-form draw-form')
  let shownId: string | undefined
  let facts: readonly Fact[] = []
  let controls: Control[] = []

  const factOf = ({ name }: Control): Fact | undefined => facts.find(fact => fact.name === name)

  // Enter takes what was written and gives the keys back to the map. In a long field it begins the next line.
  form.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !(event.target instanceof HTMLInputElement)) return
    event.preventDefault()
    event.target.blur()
  })
  form.addEventListener('change', event => {
    const control = controls.find(other => other === event.target)
    if (control === undefined) return
    const { size, change } = factOf(control)!
    change(size === 'text' ? control.value.trim() : oneLine(control.value))
    // The drawing may have refused it, such as a name without a letter.
    control.value = factOf(control)?.value ?? ''
  })

  return {
    element: form,
    /** Shows the facts of the thing with this id. The field that a person is writing in keeps what they wrote. */
    paint(id: string, next: readonly Fact[], onDelete?: () => void): void {
      facts = next
      if (id !== shownId || controls.length !== next.length) {
        shownId = id
        const fields = next.map(fieldOf)
        controls = fields.map(({ control }) => control)
        const remove = chromeButton('Delete')
        remove.addEventListener('click', () => onDelete?.())
        form.replaceChildren(...fields.map(({ row }) => row), ...onDelete === undefined ? [] : [remove])
      }
      for (const control of controls) {
        if (control !== document.activeElement) control.value = factOf(control)!.value
      }
    },
  }
}
