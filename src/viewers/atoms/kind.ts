import type { C4Kind } from '../../types.ts'

const glyphs: Record<C4Kind, string> = {
  actor: '●',
  system: '■',
  container: '▱',
  component: '▪',
}

const labels: Record<C4Kind, string> = {
  actor: 'Actor',
  system: 'System',
  container: 'Container',
  component: 'Component',
}

export function kindGlyph(kind: C4Kind): string {
  return glyphs[kind]
}

export function kindLabel(kind: C4Kind, external = false): string {
  const label = labels[kind]
  return external ? `External ${label.toLowerCase()}` : label
}

/** What the viewers say about the group that a system gets for its components without a known container. */
export const unidentifiedContainerOverview = 'Groma.md could not determine which container these components belong to. '
  + 'This group keeps them visible within their system; it does not represent an application or data store.'
