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

/** The rows of the keys box: how the keys read, and what they do. */
export const KEYS_BOX: readonly { label: string; meaning: string }[] = [
  { label: '↑ ↓ ← →', meaning: 'Select; in a flow, ↑↓ step and ← inspects From' },
  { label: 'j / k', meaning: 'Down / Up through the same selection or reading cursor' },
  { label: '+ / -', meaning: 'Zoom closer / out; Backspace also goes out' },
  { label: '1 2 3 4', meaning: 'System, Containers, Components, Close-up' },
  { label: 'Shift+arrows', meaning: 'Move the map' },
  { label: 'Click', meaning: 'Select; twice also goes inside or zooms closer' },
  { label: 'Drag, wheel', meaning: 'Move the map; Ctrl+wheel zooms at the pointer' },
  { label: 'Enter', meaning: 'Go inside or zoom closer, then open the details; in a pane, open' },
  { label: 'Space', meaning: 'Toggle a flow or task status on the map' },
  { label: 'Tab', meaning: 'Switch the focused details tab' },
  { label: 'Esc', meaning: 'Back to flow, preceding details, or the map; then select nothing' },
  { label: '/', meaning: 'Search the architecture' },
  { label: 'h', meaning: 'Browse Groma revisions' },
  { label: 'w', meaning: 'Work focus' },
  { label: 't', meaning: 'Focus hierarchy; press again to fold' },
  { label: 'd', meaning: 'Focus details; press again to fold' },
  { label: 's', meaning: 'Step the lit flow' },
  { label: 'x', meaning: 'Clear the lit flow' },
  { label: 'p', meaning: 'Project profile' },
  { label: 'r', meaning: 'Refresh' },
  { label: 'Shift+S', meaning: 'Plugins' },
  { label: '?', meaning: 'This keys box' },
  { label: 'q', meaning: 'Quit; Ctrl+C also does' },
]
