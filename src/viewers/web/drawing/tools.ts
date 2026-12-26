import type { C4Kind } from '../../../types.ts'
import { connectionMark, kindMarks } from '../atoms/kind-marks.ts'

/** What a new part is, and its name until the person gives it one. */
export interface NewPart {
  kind: C4Kind
  external: boolean
  title: string
}

export const NEW_PARTS = {
  person: { kind: 'actor', external: false, title: 'Person' },
  external: { kind: 'system', external: true, title: 'External system' },
  system: { kind: 'system', external: false, title: 'System' },
  container: { kind: 'container', external: false, title: 'Container' },
  component: { kind: 'component', external: false, title: 'Component' },
} as const satisfies Record<string, NewPart>

export type Tool = 'select' | keyof typeof NEW_PARTS | 'connect'

export interface ToolButton {
  tool: Tool
  /** The word under the icon. */
  name: string
  /** What a screen reader says. */
  label: string
  key: string
  /** The inside of a 24 by 24 SVG. */
  icon: string
}

/** The tools of the drawing bar, from left to right. The bar sets the first and the last apart from the parts between them. */
export const TOOLS: readonly ToolButton[] = [
  { tool: 'select', name: 'Select', label: 'Select and move', key: 'V', icon: '<path d="M6 4l12 8-5.2 1.2L16 19l-2.6 1.2-3-5.9L6 18V4Z"/>' },
  { tool: 'person', name: 'Person', label: 'Person', key: '1', icon: kindMarks.actor },
  { tool: 'external', name: 'External', label: 'External system', key: '2', icon: '<rect x="3" y="7.5" width="18" height="9" rx="4.5"/>' },
  { tool: 'system', name: 'System', label: 'System', key: '3', icon: kindMarks.system },
  { tool: 'container', name: 'Container', label: 'Container', key: '4', icon: kindMarks.container },
  { tool: 'component', name: 'Component', label: 'Component', key: '5', icon: kindMarks.component },
  { tool: 'connect', name: 'Connect', label: 'Connect', key: 'C', icon: connectionMark },
]

/** The part that a tool puts on the map. Select and Connect put none there. */
export function partOf(tool: Tool): NewPart | undefined {
  return tool === 'select' || tool === 'connect' ? undefined : NEW_PARTS[tool]
}
