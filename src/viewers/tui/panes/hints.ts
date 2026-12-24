import { isEmptyWorld } from '../../../empty-world.ts'
import { textWidth } from '../atoms/text.ts'
import type { ViewerTheme } from '../atoms/theme.ts'
import { nextZoom } from '../map/zoom.ts'
import type { TerminalViewModel } from '../model.ts'
import type { ViewerState } from '../navigation.ts'
import { browsedFlow } from '../navigation-lit.ts'
import type { SearchState } from '../navigation-search.ts'
import { shownFlow } from '../navigation-selection.ts'
import { noticeColor } from './bands.ts'
import { bold, chunk, lineWidth, quietText, type Line } from './text.ts'

/** The last row of the screen: the keys that do something now. */

/** A key and what it does. */
type Hint = readonly [key: string, meaning: string]

const KEYS: Hint = ['?', 'keys']
const QUIT: Hint = ['q', 'quit']
const HIERARCHY: Hint = ['t', 'hierarchy']
const TO_MAP: Hint = ['esc', 'map']
const READING: readonly Hint[] = [['↑↓', 'read'], ['enter', 'open'], HIERARCHY, ['esc', 'back'], KEYS]

export function keysLine(theme: ViewerTheme, world: TerminalViewModel, state: ViewerState, width: number): Line {
  if (isEmptyWorld(world)) return hintLine(theme, [['r', 'refresh'], QUIT], width)
  if (state.search !== undefined) return [...searchLine(theme, state.search), ...hintLine(theme, [['↑↓', 'next'], ['enter', 'keep'], ['esc', 'back']], width)]
  const notice = world.pluginSettings?.notice
  if (notice === undefined) return hintLine(theme, hintsFor(world, state), width)
  const scanners: Hint = ['S', 'scanners']
  const color = notice.message ? noticeColor(theme, notice.tone) : theme.quiet
  const own = [bold(theme, `${GAP}${scanners[0]}`), chunk(` ${scanners[1]}`, color)]
  return [...hintLine(theme, hintsFor(world, state), width - lineWidth(own)), ...own]
}

function hintsFor(world: TerminalViewModel, state: ViewerState): readonly Hint[] {
  if (state.history !== undefined) return historyHints(world, state.history.cursor)
  if (state.overlay !== undefined) return state.overlay.shows === 'keys' ? [['↑↓', 'scroll'], ['?/esc', 'close']] : [['↑↓', 'scroll'], ['p/esc', 'close'], KEYS]
  if (state.work !== undefined) return workHints(state)
  if (state.sourceView !== undefined || state.diffView !== undefined || state.taskRecord !== undefined) return READING
  return flowHints(world, state) ?? paneHints(world, state)
}

function historyHints(world: TerminalViewModel, cursor: number): readonly Hint[] {
  const close: Hint = ['h/esc', 'close']
  if (!world.revisions?.length) return [close]
  return world.revisions[cursor]?.compatible ? [['↑↓', 'revision'], ['enter', 'open'], close] : [['↑↓', 'revision'], close]
}

/** Zooming closer and out, as far as there is a zoom that way. */
function zoomHints({ zoom }: ViewerState): readonly Hint[] {
  const closer: Hint = ['+', 'closer']
  const out: Hint = ['-', 'out']
  return [closer, out].filter(hint => nextZoom(zoom, hint === closer ? 1 : -1) !== zoom)
}

function workHints(state: ViewerState): readonly Hint[] {
  const { focus } = state
  if (focus === 'details') return READING
  if (focus === 'hierarchy') return [['↑↓', 'select'], ['enter', 'open/fold'], ['space', 'show/hide'], ['d', 'details'], TO_MAP, KEYS]
  return [['arrows', 'select'], ...zoomHints(state), ['t', 'tasks'], ['d', 'details'], ['esc', 'close tasks'], KEYS]
}

function flowHints(world: TerminalViewModel, state: ViewerState): readonly Hint[] | undefined {
  if (browsedFlow(world, state) !== undefined) return [['↑↓', 'browse'], ['space/enter', 'toggle flow'], TO_MAP, KEYS]
  if (shownFlow(world, state) === undefined || state.focus === 'hierarchy') return undefined
  if (state.focus === 'architecture') return [['s', 'step'], ['d', 'details'], ['esc', 'clear'], ['arrows', 'select'], ...zoomHints(state), KEYS, QUIT]
  return state.flowReading
    ? [['↑↓', 'step'], ['enter', 'inspect to'], ['←', 'inspect from'], ['x', 'clear'], TO_MAP]
    : [['esc', 'back to flow'], ['s', 'step'], ['x', 'clear'], ['tab', 'tabs'], KEYS]
}

function paneHints(world: TerminalViewModel, state: ViewerState): readonly Hint[] {
  if (state.focus === 'hierarchy') return [['↑↓', 'select'], ['←→', 'fold'], ['enter', 'open'], TO_MAP, KEYS]
  if (state.focus === 'details') return detailsHints(world, state)
  return [
    ['arrows', 'select'], ...zoomHints(state), ...escapeHint(world, state), ['/', 'search'], ['d', 'details'], HIERARCHY,
    ...(world.work?.items.length ? [['w', 'tasks'] as const] : []), ['drag or wheel', 'move'], KEYS, QUIT,
  ]
}

/** What Escape does on the map. */
function escapeHint(world: TerminalViewModel, { currentId }: ViewerState): readonly Hint[] {
  if (currentId !== undefined) return [['esc', 'show all routes']]
  return world.revision === undefined ? [] : [['esc', 'leave revision']]
}

function detailsHints(world: TerminalViewModel, state: ViewerState): readonly Hint[] {
  if (state.detailsTab === 'tasks') return [['↑↓', 'select'], ['enter', 'open/fold'], ['tab', 'tabs'], HIERARCHY, TO_MAP, KEYS]
  const isActor = world.elements.some(element => element.representationId === state.currentId && element.kind === 'actor')
  if (isActor) return [['↑↓', 'browse'], ['space/enter', 'toggle flow'], HIERARCHY, TO_MAP, KEYS]
  return [['↑↓', 'select/scroll'], ['enter', 'follow'], ['tab', 'tabs'], HIERARCHY, TO_MAP, KEYS]
}

const GAP = '   '

/** The hints that fit, each whole. The one for all keys always stays. */
function hintLine(theme: ViewerTheme, hints: readonly Hint[], width: number): Line {
  const widthOf = ([key, meaning]: Hint): number => textWidth(key) + 1 + textWidth(meaning) + GAP.length
  let room = width + GAP.length - (hints.includes(KEYS) ? widthOf(KEYS) : 0)
  const shown = hints.filter(hint => {
    if (hint === KEYS) return true
    if (widthOf(hint) > room) return false
    room -= widthOf(hint)
    return true
  })
  return shown.flatMap(([key, meaning], index) => [bold(theme, `${index === 0 ? '' : GAP}${key}`), quietText(theme, ` ${meaning}`)])
}

function searchLine(theme: ViewerTheme, { query, matches, index }: SearchState): Line {
  const match = matches[index]
  const nothing = query.trim() === '' ? '' : 'no matches'
  const position = match === undefined ? nothing : `${index + 1} of ${matches.length} · ${match.title}`
  return [bold(theme, `/ ${query}▏`), quietText(theme, `  ${position}${GAP}`)]
}
