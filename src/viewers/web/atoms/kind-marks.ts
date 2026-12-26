import type { C4Kind } from '../../../types.ts'

/** The ● ■ ▱ ▪ marks of the four kinds. Each is the inside of a 24 by 24 SVG with a round stroke in the current color. */
export const kindMarks: Record<C4Kind, string> = {
  actor: '<circle cx="12" cy="12" r="7" fill="currentColor" stroke="none"/>',
  system: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="none"/>',
  container: '<path d="M8 6h13l-5 12H3L8 6Z"/>',
  component: '<rect x="8" y="8" width="8" height="8" rx="1.3" fill="currentColor" stroke="none"/>',
}

/** The arrow of a connection, drawn like the marks. */
export const connectionMark = '<path d="M4 12h16m-5-5 5 5-5 5"/>'
