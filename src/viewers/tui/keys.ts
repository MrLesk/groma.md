import { DRAFT_MARK, SELECTION_MARKS, STEP_MARKS, TASK_MARKS } from './map/drawing/marks.ts'
import type { ViewerAction } from './navigation.ts'

/** A key by the toolkit's name for it, and what it does. */
interface MapKey {
  name: string
  action: ViewerAction
  /** Set where the key means something else together with Shift. */
  shift?: boolean
}

/**
 * The keys that only change what the viewer shows. Those that do more, such as `/`, `r`, Shift+S and `q`, are handled in
 * `terminal-viewer.ts`. KEYS_BOX explains all of them, so a new key needs a row there as well.
 */
export const MAP_KEYS: readonly MapKey[] = [
  { name: 'up', shift: false, action: 'up' },
  { name: 'down', shift: false, action: 'down' },
  { name: 'k', action: 'up' },
  { name: 'j', action: 'down' },
  { name: 'left', shift: false, action: 'left' },
  { name: 'right', shift: false, action: 'right' },
  { name: 'up', shift: true, action: 'pan-up' },
  { name: 'down', shift: true, action: 'pan-down' },
  { name: 'left', shift: true, action: 'pan-left' },
  { name: 'right', shift: true, action: 'pan-right' },
  { name: 'return', action: 'enter' },
  { name: '+', action: 'closer' },
  { name: '=', action: 'closer' },
  { name: '-', action: 'out' },
  { name: '_', action: 'out' },
  { name: 'backspace', action: 'out' },
  { name: '1', action: 'system' },
  { name: '2', action: 'containers' },
  { name: '3', action: 'components' },
  { name: '4', action: 'close-up' },
  { name: 'space', action: 'toggle-selection' },
  { name: 'tab', action: 'tab' },
  { name: 'escape', action: 'dismiss' },
  { name: 'h', action: 'toggle-history' },
  { name: 'w', action: 'toggle-work' },
  { name: 't', action: 'toggle-hierarchy' },
  { name: 'd', action: 'toggle-details' },
  { name: 's', action: 'step-action' },
  { name: 'x', action: 'clear-action' },
  { name: 'p', action: 'toggle-profile' },
  { name: '?', action: 'toggle-keys' },
]

/** A row of the keys box. A label of up to seven letters leaves room for a meaning of nineteen on the same line. */
interface KeysBoxRow {
  label: string
  meaning: string
}

export const KEYS_BOX: readonly KeysBoxRow[] = [
  { label: '↑ ↓ ← →', meaning: 'Select' },
  { label: 'j / k', meaning: 'Down / up' },
  { label: 'Enter', meaning: 'Open what is chosen' },
  { label: '+ / -', meaning: 'Zoom closer / out' },
  { label: '1 2 3 4', meaning: 'Go to a zoom' },
  { label: '/', meaning: 'Search' },
  { label: 'd', meaning: 'Details on or off' },
  { label: 't', meaning: 'Hierarchy on or off' },
  { label: 'w', meaning: 'Tasks on or off' },
  { label: 'h', meaning: 'Revisions on or off' },
  { label: 'p', meaning: 'Project on or off' },
  { label: 'Esc', meaning: 'One step back' },
  { label: 'Click', meaning: 'Select; twice, open' },
  { label: 'Drag', meaning: 'Move the map' },
  { label: 'Wheel', meaning: 'Move the map' },
  { label: 'Ctrl', meaning: 'The wheel zooms' },
  { label: 'Shift', meaning: 'Arrows move the map' },
  { label: 'Tab', meaning: 'Next details tab' },
  { label: 'Space', meaning: 'Toggle pair or flow' },
  { label: 's', meaning: 'Next step of a flow' },
  { label: 'x', meaning: 'Clear the flow' },
  { label: 'r', meaning: 'Refresh' },
  { label: 'Shift+S', meaning: 'Plugins' },
  { label: '?', meaning: 'This list' },
  { label: 'q', meaning: 'Quit' },
]

/** The keys box also explains the marks, as the map draws them. */
export const MARKS_BOX = [
  { title: 'Selection', marks: Object.values(SELECTION_MARKS) },
  { title: 'Flow step', marks: Object.values(STEP_MARKS) },
  { title: 'Tasks and drafts', marks: [...Object.values(TASK_MARKS), DRAFT_MARK] },
]
