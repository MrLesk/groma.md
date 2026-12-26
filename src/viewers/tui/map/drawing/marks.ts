import type { WorkStage } from '../../../../work/pins.ts'
import { mixColour } from '../../../../themes/mix.ts'
import type { MapColors } from '../../atoms/colors.ts'
import { textWidth } from '../../atoms/text.ts'
import { FRAME_ROOM } from '../layout/text.ts'
import type { MapBox } from '../layout/layout.ts'
import type { Role } from '../lit.ts'
import type { Pen } from './pen.ts'

/** A sign in front of a name or of the title of a box. The keys box lists each one with its meaning. */
interface Mark {
  glyph: string
  meaning: string
}

/** What a name has to do with what is chosen, or with the step of a flow. A box shows the two of a step. */
export const SELECTION_MARKS = {
  chosen: { glyph: '●', meaning: 'Chosen' },
  uses: { glyph: '▶', meaning: 'The chosen one uses it' },
  'used by': { glyph: '◀', meaning: 'It uses the chosen one' },
  'both ways': { glyph: '↔', meaning: 'Each uses the other' },
}

export const STEP_MARKS = {
  'step source': { glyph: '●', meaning: 'Start of a flow step' },
  'step target': { glyph: '▶', meaning: 'End of a flow step' },
}

export const ROLE_MARKS: Readonly<Partial<Record<Role, Mark>>> = { ...SELECTION_MARKS, ...STEP_MARKS }

export const TASK_MARKS: Readonly<Record<WorkStage, Mark>> = {
  todo: { glyph: '◇', meaning: 'Task not started' },
  progress: { glyph: '◆', meaning: 'Task in progress' },
  done: { glyph: '✓', meaning: 'Task done' },
}

export const DRAFT_MARK: Mark = { glyph: '▫', meaning: 'Draft' }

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
  pen.put(bounds, TASK_MARKS[stage].glyph, ink, true)
  const id = ` ${taskId}${others > 0 ? ` +${others}` : ''} `
  if (textWidth(title) + FRAME_ROOM + textWidth(id) <= width) pen.write({ x: x + width - 1 - textWidth(id), y }, id, ink, selected)
}

/** Marks one end of a flow's step in front of a box's title. Names carry these marks themselves. */
export function drawStepEnd({ bounds }: MapBox, end: 'source' | 'target', pen: Pen): void {
  pen.put(bounds, STEP_MARKS[end === 'source' ? 'step source' : 'step target'].glyph, pen.colors.accent, true)
}
