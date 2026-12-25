import { RGBA } from '@opentui/core'

import { GROMA_ACCENT_ON_LIGHT, GROMA_ACCENT_ON_TINTS } from '../../../brand.ts'
import { bundledTheme } from '../../../themes/bundled.ts'
import type { Palette } from '../../../themes/definition.ts'

/** The colours of the map, each as #rrggbb. */
export interface MapColors extends Pick<Palette, 'paper' | 'ink' | 'muted' | 'line'> {
  /** Groma green: the chosen element and everything lit. */
  accent: string
  /** What an author's colour names look like. */
  elements: Palette['colors']
  /** How the screen draws a cell that shows the paper itself. */
  open: RGBA
}

/** From 0 for black to 1 for white, as the eye sees it. */
function brightness(colour: string): number {
  const [red, green, blue] = RGBA.fromHex(colour).toInts()
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255
}

/**
 * The colours of the web map's light theme on a light terminal and of its dark theme on any other. The paper is the
 * terminal's own background, which may be see-through. A terminal that does not report its background gets dark paper.
 */
export function mapColors(background?: string): MapColors {
  const light = background !== undefined && brightness(background) > 0.5
  const { paper, ink, muted, line, colors } = bundledTheme(light ? 'light' : 'dark')!.palette
  return {
    ink, muted, line, elements: colors,
    accent: light ? GROMA_ACCENT_ON_LIGHT : GROMA_ACCENT_ON_TINTS,
    paper: background ?? paper,
    open: background === undefined ? RGBA.fromHex(paper) : RGBA.defaultBackground(),
  }
}
