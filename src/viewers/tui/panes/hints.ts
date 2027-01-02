import { isEmptyWorld } from '../../../empty-world.ts'
import { fitted, textWidth } from '../atoms/text.ts'
import type { ViewerTheme } from '../atoms/theme.ts'
import { mapWindow } from '../layout.ts'
import type { TerminalViewModel } from '../model.ts'
import type { ViewerState } from '../navigation.ts'
import type { HistoryState } from '../navigation-history.ts'
import { browsedFlow } from '../navigation-lit.ts'
import type { SearchState } from '../navigation-search.ts'
import { detailsTabs, selectionPairs, shownFlow } from '../navigation-selection.ts'
import type { BandFacts } from './bands.ts'
import { bold, lineWidth, quietText, type Line } from './text.ts'

/** The last row of the screen: the keys that do something now. */

/** A key and what it does. */
type Hint = readonly [key: string, meaning: string]

const KEYS: Hint = ['?', 'keys']
const QUIT: Hint = ['q', 'quit']
const ZOOM: Hint = ['+/-', 'zoom']
const HIERARCHY: Hint = ['t', 'hierarchy']
const TO_MAP: Hint = ['esc', 'map']
const BACK: Hint = ['esc', 'back']
const READING: readonly Hint[] = [['↑↓', 'read'], ['enter', 'open'], HIERARCHY, BACK, KEYS]

export function keysLine(theme: ViewerTheme, facts: BandFacts, width: number): Line {
  const { world, state } = facts
  if (isEmptyWorld(world)) return hintLine(theme, [['r', 'refresh'], QUIT], width)
  if (state.search !== undefined) return searchLine(theme, state.search, width)
  const hints = hintsFor(world, state)
  const move = movementHint(facts)
  return hintLine(theme, move === undefined ? hints : [move, ...hints], width)
}

/** The arrows point to the parts of the map beyond the visible edges. */
function movementHint({ state, layout }: BandFacts): Hint | undefined {
  if (state.focus !== 'architecture' || state.overlay !== undefined || state.history !== undefined) return undefined
  const { width, height } = mapWindow(state)
  const { x, y } = state.camera
  const horizontal = (x > 0 ? '←' : '') + (x + width < layout.width ? '→' : '')
  const vertical = (y > 0 ? '↑' : '') + (y + height < layout.height ? '↓' : '')
  const arrows = horizontal + vertical
  return arrows === '' ? undefined : [`Shift+${arrows}`, 'move']
}

function hintsFor(world: TerminalViewModel, state: ViewerState): readonly Hint[] {
  if (state.history !== undefined) return historyHints(state.history)
  if (state.overlay !== undefined) return state.overlay.shows === 'keys' ? [['↑↓', 'scroll'], ['?/esc', 'close']] : [['↑↓', 'scroll'], ['p/esc', 'close'], KEYS]
  if (state.work !== undefined) return workHints(state)
  if (state.sourceView !== undefined || state.diffView !== undefined || state.taskRecord !== undefined) return READING
  return flowHints(world, state) ?? paneHints(world, state)
}

function historyHints({ revisions, cursor, unsupported }: HistoryState): readonly Hint[] {
  const close: Hint = ['h/esc', 'close']
  const revision = revisions?.[cursor]
  if (revision === undefined) return [close]
  return unsupported.has(revision.id) ? [['↑↓', 'revision'], close] : [['↑↓', 'revision'], ['enter', 'open'], close]
}

function workHints({ focus }: ViewerState): readonly Hint[] {
  if (focus === 'details') return READING
  if (focus === 'hierarchy') return [['↑↓', 'select'], ['enter', 'open/fold'], ['space', 'show/hide'], ['d', 'details'], TO_MAP, KEYS]
  return [['arrows', 'select'], ZOOM, ['t', 'tasks'], ['d', 'details'], ['esc', 'close tasks'], KEYS]
}

function flowHints(world: TerminalViewModel, state: ViewerState): readonly Hint[] | undefined {
  if (browsedFlow(world, state) !== undefined) return [['↑↓', 'browse'], ['space/enter', 'toggle flow'], TO_MAP, KEYS]
  if (shownFlow(world, state) === undefined || state.focus === 'hierarchy') return undefined
  if (state.focus === 'architecture') return [['s', 'step'], ['d', 'details'], ['esc', 'clear'], ['arrows', 'select'], ZOOM, KEYS, QUIT]
  return state.flowReading
    ? [['↑↓', 'step'], ['enter', 'inspect to'], ['←', 'inspect from'], ['x', 'clear'], TO_MAP]
    : [['esc', 'back to flow'], ['s', 'step'], ['x', 'clear'], ['tab', 'tabs'], KEYS]
}

function paneHints(world: TerminalViewModel, state: ViewerState): readonly Hint[] {
  if (state.focus === 'hierarchy') return [['↑↓', 'select'], ['←→', 'fold'], ['enter', 'open'], TO_MAP, KEYS]
  return state.focus === 'details' ? detailsHints(world, state) : mapHints(world, state)
}

/** The keys of the map in the order of their use, because a narrow terminal has no room for the last ones. */
function mapHints({ revision, work, project, pluginSettings }: TerminalViewModel, { currentId }: ViewerState): readonly Hint[] {
  const hints: readonly (Hint | false)[] = [
    currentId === undefined && revision !== undefined && ['esc', 'leave revision'],
    ['↑↓←→', 'select'], ZOOM, ['/', 'search'], ['d', 'details'], ['enter', 'open'], HIERARCHY,
    work !== undefined && work.items.length > 0 && ['w', 'tasks'],
    currentId !== undefined && ['esc', 'deselect'],
    ['h', 'revisions'],
    project !== undefined && ['p', 'project'],
    pluginSettings !== undefined && ['S', 'scanners'],
    KEYS, QUIT,
  ]
  return hints.filter(hint => hint !== false)
}

function detailsHints(world: TerminalViewModel, state: ViewerState): readonly Hint[] {
  if (state.detailsTab === 'tasks') return [['↑↓', 'select'], ['enter', 'open/fold'], ['tab', 'tabs'], HIERARCHY, TO_MAP, KEYS]
  const tabs: readonly Hint[] = detailsTabs(world, state.currentId).length < 2 ? [] : [['tab', 'tabs']]
  if (state.detailsTab === 'what' && state.currentId !== undefined && state.actionCursor !== undefined) {
    const pair = selectionPairs(world, state.currentId).find(row => row.relationships[0]!.id === state.actionCursor)
    if (pair !== undefined) {
      const isolated = pair.relationships.some(row => row.id === state.activeActionId)
      const action: Hint = isolated ? ['space', 'show all'] : ['space', 'isolate pair']
      const follow: Hint[] = isolated ? [['enter', 'follow']] : []
      return [action, ...follow, ['↑↓', 'select'], ...tabs, TO_MAP, KEYS]
    }
  }
  return [['↑↓', 'select/scroll'], ['enter', 'follow'], ...tabs, HIERARCHY, TO_MAP, KEYS]
}

const GAP = '   '

/** The hints that fit, each whole. The ways to all the other keys and out of the viewer always stay. */
function hintLine(theme: ViewerTheme, hints: readonly Hint[], width: number): Line {
  const gap = width < 100 ? '  ' : GAP
  const widthOf = ([key, meaning]: Hint): number => textWidth(key) + 1 + textWidth(meaning) + gap.length
  const staying = hints.filter(hint => hint === KEYS || hint === QUIT)
  let room = width + gap.length - staying.reduce((sum, hint) => sum + widthOf(hint), 0)
  const shown = hints.filter(hint => {
    if (staying.includes(hint)) return true
    if (widthOf(hint) > room) return false
    room -= widthOf(hint)
    return true
  })
  return shown.flatMap(([key, meaning], index) => [bold(theme, `${index === 0 ? '' : gap}${key}`), quietText(theme, ` ${meaning}`)])
}

/** The query, the match that is chosen, and the keys. They stay whole, so a long name of a match is cut. */
function searchLine(theme: ViewerTheme, { query, matches, index }: SearchState, width: number): Line {
  const match = matches[index]
  const keys = hintLine(theme, match === undefined ? [BACK] : [['↑↓', 'next'], ['enter', 'keep'], BACK], width)
  const typed = bold(theme, `/ ${query}▏`)
  const nothing = query.trim() === '' ? '' : 'no matches'
  const found = match === undefined ? nothing : `${index + 1} of ${matches.length} · ${match.title}`
  const room = width - lineWidth([typed, ...keys]) - 2 * GAP.length
  return [typed, quietText(theme, `${GAP}${fitted(found, room)}${GAP}`), ...keys]
}
