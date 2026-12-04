/**
 * Show: walks the card map in a terminal. It only reads.
 *
 * The window shows a part of one depth; the camera is the depth cell in the window's top left corner. Arrows
 * select the nearest card that way, Enter opens the selected container, Backspace returns to the root, the wheel
 * and the Page keys move the window, `t` switches between the dark and the light colours.
 *
 * The terminal toolkit is the one `groma view` uses: it reads keys and the mouse, and reports whether the terminal
 * is dark or light, also when that changes while the viewer runs.
 */
import { FrameBufferRenderable, RGBA, TextAttributes } from '@opentui/core'
import type { CliRenderer, KeyEvent, ThemeMode } from '@opentui/core'

import type { MapDirection } from '../../../src/viewers/tui/navigation.ts'
import type { Point } from '../../../src/types.ts'
import { paintDepth } from '../paint/paint.ts'
import { PALETTE } from '../paint/palette.ts'
import { placeDepth } from '../place/depth.ts'
import { routeDepth, type Route } from '../route/route.ts'
import type { Card, CardMapDepth, MapSource, Wire } from '../types.ts'
import { cardAt, cardInDirection, cardNearestTo, firstInside } from './select.ts'

const KEYS = '←↑↓→ select · Enter open · Backspace root · wheel PgUp PgDn < > pan · t theme · Esc clear · q quit'
/** Cells the selected card keeps between itself and the window's edges. */
const COMFORT = { x: 6, y: 2 }
/** Cells one wheel notch moves the window. */
const WHEEL = { x: 8, y: 3 }
/** Rows a Page key keeps in view from the window before. */
const PAGE_OVERLAP = 4

interface ViewerState {
  /** The id of the open container; undefined at the root. */
  container: string | undefined
  /** The key of the selected card. */
  selected: string | undefined
  theme: ThemeMode
  camera: Point
}

export interface CardMapViewer {
  /** Settles once the viewer has quit and the terminal is restored. */
  closed: Promise<void>
}

/** The selected card in words: its name, how many wires end on it, and the first wire's words. */
function describeCard(depth: CardMapDepth, card: Card): string {
  const wires = depth.wires.filter(wire => wire.from === card.key || wire.to === card.key)
  const first = wires[0] === undefined ? '' : `  ·  ${wires[0].text}`
  return `${card.title}  ·  ${wires.length} ${wires.length === 1 ? 'wire' : 'wires'}${first}`
}

/**
 * Shows the card map on `renderer` until `q` or Ctrl+C. `theme` fixes the colours; without it they follow the
 * terminal.
 */
export function mountCardMapViewer(renderer: CliRenderer, source: MapSource, theme?: ThemeMode): CardMapViewer {
  const state: ViewerState = {
    container: undefined,
    selected: undefined,
    theme: theme ?? renderer.themeMode ?? 'dark',
    camera: { x: 0, y: 0 },
  }
  // A depth is placed and routed once; selecting and moving the window never change it.
  const depths = new Map<string | undefined, { depth: CardMapDepth; routes: Map<Wire, Route> }>()
  const routed = (container: string | undefined) => {
    let known = depths.get(container)
    if (known === undefined) {
      const depth = placeDepth(source, container)
      known = { depth, routes: routeDepth(depth) }
      depths.set(container, known)
    }
    return known
  }
  const depth = (): CardMapDepth => routed(state.container).depth
  const selectedCard = (): Card | undefined => depth().cards.find(card => card.key === state.selected)

  const colors = new Map<string, RGBA>()
  const rgba = (hex: string): RGBA => {
    let color = colors.get(hex)
    if (color === undefined) {
      color = RGBA.fromHex(hex)
      colors.set(hex, color)
    }
    return color
  }

  const map = new FrameBufferRenderable(renderer, {
    width: 1,
    height: 1,
    flexGrow: 1,
    onSizeChange: () => act(clampCamera),
    onMouseDown: event => act(() => click(event.x - map.x, event.y - map.y)),
    onMouseScroll(event) {
      const direction = event.scroll?.direction
      const sideways = direction === 'left' || direction === 'right' || event.modifiers.shift
      const sign = direction === 'up' || direction === 'left' ? -1 : 1
      act(() => (sideways ? pan(sign * WHEEL.x, 0) : pan(0, sign * WHEEL.y)))
    },
  })
  map.width = '100%'
  renderer.root.add(map)

  /** The window onto the depth: the whole buffer except the status row at its bottom. */
  function windowSize(): { width: number; height: number } {
    return { width: map.frameBuffer.width, height: Math.max(0, map.frameBuffer.height - 1) }
  }

  function clampCamera(): void {
    const view = windowSize()
    state.camera.x = Math.max(0, Math.min(depth().width - view.width, state.camera.x))
    state.camera.y = Math.max(0, Math.min(depth().height - view.height, state.camera.y))
  }

  /** Moves the camera only as far as it takes to keep the selected card a few cells inside the window. */
  function follow(): void {
    const card = selectedCard()
    const view = windowSize()
    if (card !== undefined) {
      const { x, y, width, height } = card.bounds
      state.camera.x = Math.min(state.camera.x, x - COMFORT.x)
      state.camera.x = Math.max(state.camera.x, x + width + COMFORT.x - view.width)
      state.camera.y = Math.min(state.camera.y, y - COMFORT.y)
      state.camera.y = Math.max(state.camera.y, y + height + COMFORT.y - view.height)
    }
    clampCamera()
  }

  function pan(dx: number, dy: number): void {
    state.camera.x += dx
    state.camera.y += dy
    clampCamera()
  }

  function open(container: string | undefined, selected: string | undefined): void {
    state.container = container
    state.selected = selected
    state.camera = { x: 0, y: 0 }
    follow()
  }

  /** The first arrow selects the card nearest the middle of the window; later arrows move from the selected card. */
  function select(direction: MapDirection): void {
    const current = selectedCard()
    const view = windowSize()
    const next = current === undefined
      ? cardNearestTo(depth(), state.camera.x + view.width / 2, state.camera.y + view.height / 2)
      : cardInDirection(depth(), current, direction)
    state.selected = next?.key ?? state.selected
    follow()
  }

  /** A click selects the card under it, or clears the selection on free ground. The status row takes no clicks. */
  function click(column: number, row: number): void {
    if (row >= windowSize().height) return
    state.selected = cardAt(depth(), state.camera.x + column, state.camera.y + row)?.key
  }

  /** Enter on a container card opens the container and selects its first card. */
  function enter(): void {
    const card = selectedCard()
    if (card?.kind === 'container') open(card.key, firstInside(routed(card.key).depth)?.key)
  }

  /** Backspace returns to the root with the container that was open selected. */
  function back(): void {
    if (state.container !== undefined) open(undefined, state.container)
  }

  const halfWindow = (): number => Math.floor(windowSize().width / 2)
  /** What each key changes, by the toolkit's key name. `<` and `>` also work unshifted. */
  const onKey: Record<string, () => void> = {
    up: () => select('up'),
    down: () => select('down'),
    left: () => select('left'),
    right: () => select('right'),
    return: enter,
    backspace: back,
    escape: () => { state.selected = undefined },
    pageup: () => pan(0, PAGE_OVERLAP - windowSize().height),
    pagedown: () => pan(0, windowSize().height - PAGE_OVERLAP),
    '<': () => pan(-halfWindow(), 0),
    ',': () => pan(-halfWindow(), 0),
    '>': () => pan(halfWindow(), 0),
    '.': () => pan(halfWindow(), 0),
    t: () => { state.theme = state.theme === 'dark' ? 'light' : 'dark' },
    q: () => renderer.destroy(),
  }

  /** The part of the depth the window shows; cells past the depth's edges stay ground. */
  function drawWindow(view: { width: number; height: number }): void {
    const { depth: shown, routes } = routed(state.container)
    const cells = paintDepth(shown, routes, state.selected, PALETTE[state.theme])
    for (let row = 0; row < view.height; row += 1) {
      for (let column = 0; column < view.width; column += 1) {
        const cell = cells[state.camera.y + row]?.[state.camera.x + column]
        if (cell === undefined) continue
        const attributes = cell.bold ? TextAttributes.BOLD : TextAttributes.NONE
        map.frameBuffer.setCell(column, row, cell.glyph, rgba(cell.ink), rgba(cell.fill), attributes)
      }
    }
  }

  /** The bottom row: where the viewer is, then the selected card or the keys. */
  function drawStatus(view: { width: number; height: number }): void {
    const palette = PALETTE[state.theme]
    const card = selectedCard()
    const where = `${state.container ?? 'root'} · ${state.theme} · ${depth().width}×${depth().height}`
    const what = card === undefined ? KEYS : describeCard(depth(), card)
    const status = ` ${where}  │  ${what}`.slice(0, view.width).padEnd(view.width)
    map.frameBuffer.drawText(status, 0, view.height, rgba(palette.text), rgba(palette.chrome))
  }

  function draw(): void {
    if (renderer.isDestroyed) return
    const view = windowSize()
    map.frameBuffer.clear(rgba(PALETTE[state.theme].ground))
    drawWindow(view)
    drawStatus(view)
    map.requestRender()
  }

  /** Applies one change and draws the result. Every input goes through here, so the screen never lags the state. */
  function act(change: () => void): void {
    change()
    draw()
  }

  renderer.keyInput.on('keypress', (key: KeyEvent) => {
    const change = key.ctrl && key.name === 'c' ? onKey.q : onKey[key.name]
    if (change !== undefined) act(change)
  })
  if (theme === undefined) renderer.on('theme_mode', mode => act(() => { state.theme = mode }))
  draw()
  return { closed: renderer.closed }
}
