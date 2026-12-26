import { isTextField } from '../chrome/shortcuts.ts'
import { TOOLS, type Tool } from './tools.ts'

/** What a key asks of a drawing. */
export type KeyAction = Tool | 'undo' | 'redo' | 'remove' | 'escape'

/** Undefined for a key that belongs to the rest of the page. A text field keeps every key but Escape. */
export function keyAction(event: KeyboardEvent): KeyAction | undefined {
  if (event.key === 'Escape') return 'escape'
  if (isTextField(event.target) || event.altKey) return undefined
  if (event.metaKey || event.ctrlKey) {
    if (event.key.toLowerCase() !== 'z') return undefined
    return event.shiftKey ? 'redo' : 'undo'
  }
  if (event.key === 'Backspace' || event.key === 'Delete') return 'remove'
  return TOOLS.find(({ key }) => key === event.key.toUpperCase())?.tool
}
