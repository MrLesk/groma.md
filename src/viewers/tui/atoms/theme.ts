import { RGBA } from '@opentui/core'

import { mixColour } from '../../../themes/mix.ts'
import type { Origin } from '../../../types.ts'
import type { TokenKind } from '../../source/highlight.ts'
import { mapColors, type MapColors } from './colors.ts'

export interface ViewerTheme extends Record<Origin, RGBA> {
  background: RGBA
  foreground: RGBA
  /** The palette's bright black: frames and text that stay quiet. */
  quiet: RGBA
  /** Groma green, for everything lit and for the ground of the cursor row. */
  selected: RGBA
  /** The text of the cursor row. */
  onSelected: RGBA
  added: RGBA
  removed: RGBA
  modified: RGBA
  syntax: Record<TokenKind, RGBA>
}

/**
 * Nearly every colour is an intent the terminal resolves itself: its default foreground and background, and palette
 * colors for quiet text, syntax and diffs, so switching the terminal theme recolours the panes live, as the splash
 * does. Only the green and the text on it are the map's own.
 */
export function viewerTheme({ accent, paper }: MapColors = mapColors()): ViewerTheme {
  const foreground = RGBA.defaultForeground()
  const quiet = RGBA.fromIndex(8)
  return {
    background: RGBA.defaultBackground(),
    foreground,
    quiet,
    selected: RGBA.fromHex(accent),
    onSelected: RGBA.fromHex(paper),
    added: RGBA.fromIndex(2),
    removed: RGBA.fromIndex(1),
    modified: RGBA.fromIndex(3),
    syntax: {
      comment: quiet,
      function: RGBA.fromIndex(3),
      keyword: RGBA.fromIndex(5),
      number: RGBA.fromIndex(6),
      string: RGBA.fromIndex(2),
      type: RGBA.fromIndex(4),
    },
    observed: foreground,
    virtual: foreground,
    draft: quiet,
  }
}

/** How much ink the ground of the rows above and below the map has, and the quiet text on it. */
const BAND_GROUND = 0.07
const BAND_TEXT = 0.6

/** The rows above and below the map have a ground of their own, so their text takes the colours of the map. */
export function bandTheme(theme: ViewerTheme, { paper, ink }: MapColors): ViewerTheme {
  return {
    ...theme,
    background: RGBA.fromHex(mixColour(paper, ink, BAND_GROUND)),
    foreground: RGBA.fromHex(ink),
    quiet: RGBA.fromHex(mixColour(paper, ink, BAND_TEXT)),
  }
}
