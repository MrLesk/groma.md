import type { ArchitectureSearch } from '../../search.ts'
import type { TerminalViewModel } from './model.ts'
import { goToElement } from './navigation-selection.ts'
import type { ViewerState } from './navigation.ts'
import type { AnnotatedElement } from '../../types.ts'

export type SearchInput =
  | { type: 'open' }
  | { type: 'char'; char: string }
  | { type: 'delete' }
  | { type: 'next' }
  | { type: 'previous' }
  | { type: 'accept' }
  | { type: 'cancel' }

export interface SearchState {
  query: string
  index: number
  matches: AnnotatedElement[]
  /** What Escape returns to. */
  before: ViewerState
}

/** The current match drives selection live; no match leaves the view alone. */
function followMatch(world: TerminalViewModel, state: ViewerState): ViewerState {
  const search = state.search
  if (!search) return state
  const match = search.matches[search.index]
  return match === undefined ? state : goToElement(world, state, match)
}

function find(architectureSearch: ArchitectureSearch, query: string): AnnotatedElement[] {
  return architectureSearch.find(query).map(result => result.element)
}

/** An open search looks again in a newly read architecture. The current match stays; when it is gone, the best one takes its place. */
export function searchAgain(world: TerminalViewModel, architectureSearch: ArchitectureSearch, state: ViewerState): ViewerState {
  const { search } = state
  if (search === undefined) return state
  const matches = find(architectureSearch, search.query)
  const current = search.matches[search.index]?.representationId
  const index = matches.findIndex(match => match.representationId === current)
  const next = { ...state, search: { ...search, matches, index: Math.max(0, index) } }
  return index < 0 ? followMatch(world, next) : next
}

export function reduceSearch(
  world: TerminalViewModel,
  architectureSearch: ArchitectureSearch,
  state: ViewerState,
  input: SearchInput,
): ViewerState {
  if (input.type === 'open') {
    return { ...state, search: { query: '', index: 0, matches: [], before: state } }
  }
  const search = state.search
  if (!search) return state
  if (input.type === 'char' || input.type === 'delete') {
    const query = input.type === 'char'
      ? search.query + input.char
      : search.query.slice(0, -1)
    const matches = find(architectureSearch, query)
    return followMatch(world, { ...state, search: { ...search, query, matches, index: 0 } })
  }
  if (input.type === 'next' || input.type === 'previous') {
    const count = search.matches.length
    if (count === 0) return state
    const step = input.type === 'next' ? 1 : -1
    const index = (search.index + step + count) % count
    return followMatch(world, { ...state, search: { ...search, index } })
  }
  if (input.type === 'accept') {
    return { ...state, search: undefined }
  }
  // The outline of the source files is read again, because it may have arrived during the search.
  return { ...search.before, screen: state.screen, codeStructure: undefined }
}
