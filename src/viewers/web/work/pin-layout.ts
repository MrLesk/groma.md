import type { Point } from '../../../types.ts'

/** Leave room for the badge's focus ring and selection marker. */
const HEAD_GAP = 7
/** Screen pixels from the foot up to the label of a pin standing straight. */
const STEM = 22

export interface PinArea {
  left: number
  right: number
  top: number
  bottom: number
}

const UNBOUNDED: PinArea = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }

/** Try the gaps in one row from left to right. Occupied boxes are ordered by left edge. */
function gapInRow(boxes: PinArea[], center: number, half: number, row: PinArea): number {
  let start = row.left + half
  let nearest = Infinity
  function consider(end: number) {
    if (end < start) return
    const x = Math.max(start, Math.min(center, end))
    if (Math.abs(x - center) < Math.abs(nearest - center)) nearest = x
  }
  for (const box of boxes) {
    if (box.left >= row.right) break
    if (box.bottom <= row.top || box.top >= row.bottom) continue
    consider(box.left - half)
    start = Math.max(start, box.right + half)
  }
  consider(row.right - half)
  return nearest
}

/** Prefer a short upright stem. Use the rows below the anchor when the map above it is crowded. */
function closestHead(boxes: PinArea[], anchor: Point, half: number, pitch: number, area: PinArea): Point | undefined {
  let best: Point | undefined
  let distance = Infinity
  function consider(rise: number) {
    const bottom = anchor.y - rise + (rise < 0 ? pitch : 0)
    const top = bottom - pitch
    if (top < area.top || bottom > area.bottom) return
    const x = gapInRow(boxes, anchor.x, half, { left: area.left, right: area.right, top, bottom })
    const length = Math.hypot(x - anchor.x, bottom - anchor.y)
    if (length < distance) {
      best = { x, y: bottom }
      distance = length
    }
  }
  for (let rise = STEM; rise <= Math.min(distance, area.bottom - area.top); rise += pitch) {
    consider(rise)
    if (area !== UNBOUNDED) consider(-rise)
  }
  return best
}

/** Reserve space for each visible badge and label, in task order. Each layout lasts one scale and view. */
export function createPinLayout(area: PinArea) {
  const occupied: PinArea[] = []
  return function placeHead(anchor: Point, size: { width: number; height: number }) {
    const half = (size.width + HEAD_GAP) / 2
    const pitch = size.height + HEAD_GAP
    // Keep an off-screen element's pin with the element. In a full frame, space the overflow out as usual.
    const inside = anchor.x >= area.left && anchor.x <= area.right && anchor.y >= area.top && anchor.y <= area.bottom
    const slot = inside ? closestHead(occupied, anchor, half, pitch, area) : undefined
    const { x, y } = slot ?? closestHead(occupied, anchor, half, pitch, UNBOUNDED)!
    const box = { left: x - half, right: x + half, top: y - pitch, bottom: y }
    const index = occupied.findIndex(other => other.left > box.left)
    occupied.splice(index < 0 ? occupied.length : index, 0, box)

    const offset = x - anchor.x
    const rise = anchor.y - y
    // Below the anchor, the stem meets the top of the badge instead of crossing it.
    const stemRise = rise < 0 ? rise + size.height : rise
    return { offset, rise, lean: Math.atan2(offset, stemRise), length: Math.hypot(offset, stemRise) }
  }
}
