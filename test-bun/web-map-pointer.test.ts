import assert from 'node:assert/strict'

import { test } from 'bun:test'

import type { IsoMap } from '../src/viewers/web/iso/painting/map.ts'
import { bindMapPointer, type MapTool } from '../src/viewers/web/iso/camera/pointer.ts'

/**
 * The map pane at the window's origin, reduced to what the gesture binding touches. Every press lands on the part
 * `pressed`, or on the empty sheet.
 */
function mapPane(pressed?: string, tool?: (calls: unknown[]) => MapTool) {
  const listeners = new Map<string, (event: object) => void>()
  const svg = { addEventListener: (type: string, listener: (event: object) => void) => { listeners.set(type, listener) }, setPointerCapture() {} }
  const map = {
    svg, hitId: () => pressed, idAt: () => undefined, isSheet: () => pressed === undefined, isProjectEdit: () => false, dragging() {},
  } as unknown as IsoMap
  const host = { addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) } as unknown as HTMLElement
  const calls: unknown[] = []
  bindMapPointer(host, map, {
    tool: () => tool?.(calls),
    orbiting: () => false,
    hold() {},
    pan: (dx, dy) => { calls.push(['pan', dx, dy]) },
    glide() {},
    orbit: (dx, dy) => { calls.push(['orbit', dx, dy]) },
    zoom: (factor, point) => { calls.push(['zoom', factor, point]) },
    select: id => { calls.push(['select', id]) },
    deselect: () => { calls.push(['deselect']) },
    editProject: () => { calls.push(['editProject']) },
  })
  const fire = (type: string, pointerId: number, clientX: number, clientY: number, shiftKey = false) => {
    listeners.get(type)?.({ pointerId, clientX, clientY, button: 0, shiftKey })
  }
  return { calls, fire }
}

/** A tool that carries the part `mine` and leaves the rest to the map. */
function carriesMine(calls: unknown[]): MapTool {
  return {
    hover() {},
    leave() {},
    tap: () => false,
    drag: id => id !== 'mine' ? undefined : {
      move: ({ x, y }) => { calls.push(['carry', x, y]) },
      drop: () => { calls.push(['drop']) },
      cancel: () => { calls.push(['cancel']) },
    },
  }
}

test.concurrent('two fingers zoom about their midpoint without selecting, and the finger left keeps panning', () => {
  const pinch = mapPane()
  pinch.fire('pointerdown', 1, 100, 100)
  pinch.fire('pointerdown', 2, 140, 100)
  pinch.fire('pointermove', 2, 180, 100)
  pinch.fire('pointerup', 2, 180, 100)
  pinch.fire('pointermove', 1, 90, 100)
  pinch.fire('pointerup', 1, 90, 100)
  assert.deepEqual(pinch.calls, [
    ['pan', 20, 0],
    ['zoom', 2, { x: 140, y: 100 }],
    ['pan', -10, 0],
  ])

  const tap = mapPane()
  tap.fire('pointerdown', 1, 100, 100)
  tap.fire('pointerdown', 2, 140, 100)
  tap.fire('pointerup', 2, 140, 100)
  tap.fire('pointerup', 1, 100, 100)
  assert.deepEqual(tap.calls, [])
})

test.concurrent('a tool carries its own part, and every other drag moves the map', () => {
  const drag = (pressed: string, shiftKey: boolean) => {
    const pane = mapPane(pressed, carriesMine)
    pane.fire('pointerdown', 1, 100, 100, shiftKey)
    pane.fire('pointermove', 1, 130, 100, shiftKey)
    pane.fire('pointerup', 1, 130, 100, shiftKey)
    return pane.calls
  }
  assert.deepEqual(drag('mine', false), [['carry', 130, 100], ['drop']])
  assert.deepEqual(drag('mine', true), [['pan', 30, 0]])
  assert.deepEqual(drag('other', false), [['pan', 30, 0]])
})

test.concurrent('a second finger lets go of the part without putting it down, and the two move the map', () => {
  const pane = mapPane('mine', carriesMine)
  pane.fire('pointerdown', 1, 100, 100)
  pane.fire('pointermove', 1, 130, 100)
  pane.fire('pointerdown', 2, 170, 100)
  pane.fire('pointermove', 2, 210, 100)
  pane.fire('pointerup', 2, 210, 100)
  pane.fire('pointerup', 1, 130, 100)
  assert.deepEqual(pane.calls, [
    ['carry', 130, 100],
    ['cancel'],
    ['pan', 20, 0],
    ['zoom', 2, { x: 170, y: 100 }],
  ])
})
