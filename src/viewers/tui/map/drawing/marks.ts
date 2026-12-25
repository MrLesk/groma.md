import type { WorkStage } from '../../../../work/pins.ts'
import { mixColour } from '../../../../themes/mix.ts'
import type { MapColors } from '../../atoms/colors.ts'
import { textWidth } from '../../atoms/text.ts'
import { FRAME_ROOM } from '../layout/text.ts'
import type { MapBox } from '../layout/layout.ts'
import type { Pen } from './pen.ts'

/** The task that stands on a box or a name. */
export interface TaskMark {
  /** The key of that box or name. */
  key: string
  taskId: string
  /** How many more tasks stand there. */
  others: number
  stage: WorkStage
  /** The task the reader chose in the task list. */
  selected: boolean
}

export const TASK_GLYPHS: Readonly<Record<WorkStage, string>> = { todo: '◇', progress: '◆', done: '✓' }
const QUIET = 0.6

/** Work in progress is green, any other is quiet. */
export function taskInk(stage: WorkStage, ground: string, colors: MapColors): string {
  return stage === 'progress' ? colors.accent : mixColour(ground, colors.ink, QUIET)
}

/** Draws a task in front of a box's title, as it stands in front of a name, and its id at the right end when there is room. */
export function drawTask({ taskId, others, stage, selected }: TaskMark, { bounds, title }: MapBox, pen: Pen): void {
  const { x, y, width } = bounds
  const { colors } = pen
  const ink = selected ? colors.ink : taskInk(stage, pen.cellAt(bounds)?.ground ?? colors.paper, colors)
  pen.put(bounds, TASK_GLYPHS[stage], ink, true)
  const id = ` ${taskId}${others > 0 ? ` +${others}` : ''} `
  if (textWidth(title) + FRAME_ROOM + textWidth(id) <= width) pen.write({ x: x + width - 1 - textWidth(id), y }, id, ink, selected)
}

/** Marks one end of a flow's step in front of a box's title. Names carry these marks themselves. */
export function drawStepEnd({ bounds }: MapBox, end: 'source' | 'target', pen: Pen): void {
  pen.put(bounds, end === 'source' ? '●' : '▶', pen.colors.accent, true)
}
