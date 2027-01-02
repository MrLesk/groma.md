import { givesId, kebabCase, oneLine } from '../../../naming.ts'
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

/** Existing names can be chosen directly. A new one needs an explicit Create or Enter. */
function groupField(fact: Fact) {
  const row = node('div', '', 'draw-group')
  const label = node('label', fact.label)
  const input = node('input')
  input.name = fact.name
  const list = node('datalist')
  list.id = 'draw-group-names'
  input.setAttribute('list', list.id)
  const create = chromeButton('')
  create.hidden = true
  label.append(input, list)
  row.append(label, create)

  function reset(): void {
    input.value = fact.value
    create.hidden = true
  }

  function apply(): void {
    const name = oneLine(input.value)
    if (name !== fact.value && (name === '' || givesId(name))) fact.change(name)
    reset()
  }

  input.addEventListener('input', () => {
    const name = oneLine(input.value)
    create.hidden = !givesId(name) || fact.known!.some(title => kebabCase(title) === kebabCase(name))
    create.textContent = `Create “${name}”`
  })
  input.addEventListener('change', () => { if (create.hidden) apply() })
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && !create.hidden) apply()
  })
  create.addEventListener('mousedown', event => event.preventDefault())
  create.addEventListener('click', apply)
  row.addEventListener('focusout', event => {
    if (event.relatedTarget !== create && event.relatedTarget !== input) reset()
  })

  return {
    row,
    paint(next: Fact): void {
      fact = next
      list.replaceChildren(...fact.known!.map(title => Object.assign(node('option'), { value: title })))
      if (!row.contains(document.activeElement)) reset()
    },
  }
}

function fieldOf(fact: Fact, preview: (changed: boolean) => void) {
  if (fact.known !== undefined) return groupField(fact)
  const row = node('label', fact.label)
  const control = node(fact.size === undefined ? 'input' : 'textarea')
  control.name = fact.name
  row.append(control)
  const value = () => fact.size === 'text' ? control.value.trim() : oneLine(control.value)
  // Show the effect on Save as soon as the text changes. Leaving the field still makes one undo step.
  control.addEventListener('input', () => preview(value() !== fact.value))
  control.addEventListener('change', () => {
    if (value() !== fact.value) fact.change(value())
    preview(false)
    // The drawing may have refused it, such as a name without a letter.
    control.value = fact.value
  })
  return {
    row,
    paint(next: Fact): void {
      fact = next
      if (control !== document.activeElement) control.value = fact.value
    },
  }
}

/**
 * The facts of one thing on the map. A field is no write: what it says becomes a step of the drawing, which undo takes
 * back and only Save stores.
 */
export function createFactsForm(preview: (changed: boolean) => void) {
  const form = node('form', '', 'write-form draw-form')
  let shownId: string | undefined
  let fields: ReturnType<typeof fieldOf>[] = []
  const remove = chromeButton('')

  // Enter takes what was written and gives the keys back to the map. In a long field it begins the next line.
  form.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !(event.target instanceof HTMLInputElement)) return
    event.preventDefault()
    event.target.blur()
  })

  return {
    element: form,
    /** Shows the facts of the thing with this id. The field that a person is writing in keeps what they wrote. */
    paint(id: string, next: readonly Fact[], removal?: { label: string; run: () => void }): void {
      if (id !== shownId || fields.length !== next.length) {
        shownId = id
        fields = next.map(field => fieldOf(field, preview))
        form.replaceChildren(...fields.map(({ row }) => row), ...removal === undefined ? [] : [remove])
      }
      if (removal !== undefined) {
        remove.textContent = removal.label
        remove.onclick = removal.run
      }
      for (const [index, field] of fields.entries()) field.paint(next[index]!)
    },
  }
}
