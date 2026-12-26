import { createArchitectureSearch, createGroupSearch } from '../../search.ts'
import { groupChoices, type Choice } from './choices.ts'
import type { TerminalViewModel } from './model.ts'
import { goToChoice } from './navigation-selection.ts'
import type { ViewerState } from './navigation.ts'

/** Finds what the reader can choose, the best match first. */
export interface MapSearch {
  find(query: string): Choice[]
}

/** Searches the elements and the stored groups of one architecture. */
export function createMapSearch(world: TerminalViewModel): MapSearch {
  const elements = createArchitectureSearch(world.elements)
  const groups = createGroupSearch(world.groups, world.elements)
  const onMap = groupChoices(world)
  return {
    find(query) {
      const matches = [
        ...elements.find(query).map(({ element, score }) => ({ choice: element, score })),
        ...groups.find(query).flatMap(({ group, score }) =>
          onMap.filter(({ groupId }) => groupId === group.id).map(choice => ({ choice, score }))),
      ]
      return matches.sort((a, b) => a.score - b.score).map(({ choice }) => choice)
    },
  }
}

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
  matches: Choice[]
  /** What Escape returns to. */
  before: ViewerState
}

/** The map chooses the current match. Without one it is as it was before the search. */
function followMatch(world: TerminalViewModel, state: ViewerState): ViewerState {
  const { search } = state
  if (search === undefined) return state
  const match = search.matches[search.index]
  return match === undefined ? { ...beforeSearch(state, search), search } : goToChoice(world, state, match)
}

/** The outline of the source files is read again, because it may have arrived during the search. */
function beforeSearch({ screen }: ViewerState, { before }: SearchState): ViewerState {
  return { ...before, screen, codeStructure: undefined }
}

/** An open search looks again in a newly read architecture. The current match stays; when it is gone, the best one takes its place. */
export function searchAgain(world: TerminalViewModel, mapSearch: MapSearch, state: ViewerState): ViewerState {
  const { search } = state
  if (search === undefined) return state
  const matches = mapSearch.find(search.query)
  const current = search.matches[search.index]?.representationId
  const index = matches.findIndex(match => match.representationId === current)
  const next = { ...state, search: { ...search, matches, index: Math.max(0, index) } }
  return index < 0 ? followMatch(world, next) : next
}

export function reduceSearch(
  world: TerminalViewModel,
  mapSearch: MapSearch,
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
    const matches = mapSearch.find(query)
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
    return search.matches.length === 0 ? state : { ...state, search: undefined }
  }
  return beforeSearch(state, search)
}
