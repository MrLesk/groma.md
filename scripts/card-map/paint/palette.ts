/**
 * The colours of the card map, once for a dark terminal and once for a light one.
 *
 * `groma view` draws only in the terminal's own colours, so it never needs to know the theme. The card look needs
 * fills a terminal does not offer: a card's fill, the band behind its description, chips and label pills are each
 * a small step away from the ground. So the card map carries its own colours for both themes, and every cell it
 * paints sets both its ink and its fill.
 */
import type { ThemeMode } from '@opentui/core'

import type { CardKind } from '../types.ts'

/** The ink and the fill of one chip. */
export interface ChipColor {
  ink: string
  fill: string
}

/** One name means the same thing in both palettes. Every colour is a `#rrggbb` string. */
export interface Palette {
  /** The free sheet behind everything. */
  ground: string
  /** The dots of the quiet grid on free ground. */
  dot: string
  /** A card's fill. */
  card: string
  /** The darker band behind a card's description. */
  band: string
  /** The loudest ink: card names and surface names. */
  strong: string
  /** Port rows, wire labels and the status row. */
  text: string
  /** Descriptions and notes. */
  dim: string
  /** Group names and badges. */
  muted: string
  /** Frames that stay in the background: islands and groups. */
  quiet: string
  /** A card's frame. */
  frame: string
  /** The open container's frame, and the frame of a collapsed container. */
  container: string
  /** A wire that is not lit. */
  wire: string
  /** The port of a wire that is not lit. */
  port: string
  /** What a selection lights: its wires, their ports, and the frames of the cards at their far ends. */
  lit: string
  /** The fill behind a wire label, and behind a lit wire's label. */
  pill: string
  pillLit: string
  /** The fill of the status row and of badges. */
  chrome: string
  chip: {
    /** Tag chips cycle through these by the tag's rank: pink, blue, yellow, teal, orange. */
    tags: readonly ChipColor[]
    /** A kind chip's colours. No card is a system, so `system` only keeps the record complete. */
    kind: Record<CardKind, ChipColor>
  }
}

const DARK_COMPONENT: ChipColor = { ink: '#9aa7b8', fill: '#1d2836' }
const LIGHT_COMPONENT: ChipColor = { ink: '#525e6f', fill: '#e3e8ee' }

export const PALETTE: Record<ThemeMode, Palette> = {
  dark: {
    ground: '#0b1018',
    dot: '#243043',
    card: '#101a28',
    band: '#070c13',
    strong: '#f2f5f9',
    text: '#d5dce6',
    dim: '#7a8798',
    muted: '#8b98a9',
    quiet: '#2a3a52',
    frame: '#3b5f8a',
    container: '#23707a',
    wire: '#3d79c9',
    port: '#4f9dff',
    lit: '#f0a23b',
    pill: '#1c2738',
    pillLit: '#3a2a0c',
    chrome: '#141d2b',
    chip: {
      tags: [
        { ink: '#f590d6', fill: '#4a183f' },
        { ink: '#8cc2ff', fill: '#15325a' },
        { ink: '#d4c35c', fill: '#3f3810' },
        { ink: '#5fd9cf', fill: '#0e403c' },
        { ink: '#f7b055', fill: '#4d2e0b' },
      ],
      kind: {
        component: DARK_COMPONENT,
        system: DARK_COMPONENT,
        container: { ink: '#5fd9cf', fill: '#0e403c' },
        actor: { ink: '#c9a6ff', fill: '#34205c' },
        external: { ink: '#b9c3d0', fill: '#263245' },
      },
    },
  },
  light: {
    ground: '#f3f5f8',
    dot: '#c5ceda',
    card: '#ffffff',
    band: '#edf1f6',
    strong: '#0c121b',
    text: '#27323f',
    dim: '#5f6c7e',
    muted: '#566374',
    quiet: '#b7c2d0',
    frame: '#7391b8',
    container: '#17848e',
    wire: '#3a78cf',
    port: '#1c68d8',
    lit: '#c05f00',
    pill: '#dfe6ef',
    pillLit: '#ffe6c2',
    chrome: '#e3e8ef',
    chip: {
      tags: [
        { ink: '#951672', fill: '#f9d8ee' },
        { ink: '#0b4c99', fill: '#d5e5fb' },
        { ink: '#655800', fill: '#efe6b0' },
        { ink: '#0a625c', fill: '#cdeeea' },
        { ink: '#874700', fill: '#fbe2c0' },
      ],
      kind: {
        component: LIGHT_COMPONENT,
        system: LIGHT_COMPONENT,
        container: { ink: '#0a625c', fill: '#cdeeea' },
        actor: { ink: '#572ba3', fill: '#e6dafb' },
        external: { ink: '#445062', fill: '#dce2ea' },
      },
    },
  },
}
