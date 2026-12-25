import { mixColour } from '../../../../themes/mix.ts'
import type { MapName } from '../layout/layout.ts'
import { isLit, type Role } from '../lit.ts'
import { TASK_GLYPHS, taskInk, type TaskMark } from './marks.ts'
import type { Pen } from './pen.ts'

/** The mark in front of a name says what the name has to do with what is chosen or with a flow. */
const MARKS: Partial<Record<Role, string>> = {
  chosen: '●', uses: '▶', 'used by': '◀', 'both ways': '↔', 'step source': '●', 'step target': '▶',
}
const MARK = 0.85
/** How much ink is left of a name that has nothing to do with what is lit, and of the line about a name. */
const QUIET_NAME = 0.72
const ABOUT = 0.55
const QUIET_ABOUT = 0.42

/** Draws a name on the ground of its list. When its mark has nothing else to say, it shows a task that stands there. */
export function drawName({ bounds, title, about, color, draft }: MapName, ground: string, role: Role, pen: Pen, task?: TaskMark): void {
  const { x, y, width } = bounds
  const { colors } = pen
  if (role === 'chosen') pen.fill({ x: x - 1, y, width: width + 1, height: 1 }, colors.accent)
  const litInk = role === 'chosen' ? colors.paper : colors.accent
  const lit = isLit(role) ? litInk : undefined
  const elementInk = color === undefined ? colors.muted : colors.elements[color]
  const own = { mark: draft ? '▫' : '▪', ink: mixColour(ground, elementInk, MARK) }
  const { mark, ink } = task === undefined ? own : { mark: TASK_GLYPHS[task.stage], ink: taskInk(task.stage, ground, colors) }
  pen.put({ x, y }, MARKS[role] ?? mark, lit ?? ink)
  const titleInk = role === 'quiet' ? mixColour(ground, colors.ink, QUIET_NAME) : colors.ink
  pen.write({ x: x + 2, y }, title, lit ?? titleInk, lit !== undefined)
  if (about !== undefined) pen.write({ x: x + 2, y: y + 1 }, about, mixColour(ground, colors.ink, role === 'quiet' ? QUIET_ABOUT : ABOUT))
}
