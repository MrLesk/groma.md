import type { TerminalViewModel } from './model.ts'
import type { ViewerAction, ViewerState } from './navigation.ts'
import { goToChoice, treeRowId } from './navigation-selection.ts'
import { toggleFlow } from './flow-navigation.ts'
import { semanticTreeRows, type TreeRow, type TreeState } from './tree.ts'

/** The rows of the hierarchy, open down to the one for what is chosen. */
export function treeRows(world: TerminalViewModel, { currentId, tree }: Pick<ViewerState, 'currentId' | 'tree'>): TreeRow[] {
  const chosen = treeRowId(world, currentId)
  return semanticTreeRows(world, chosen === undefined ? [] : [chosen], tree)
}

function expandRow(tree: TreeState, id: string): TreeState {
  const expanded = new Set(tree.expanded).add(id)
  const collapsed = new Set(tree.collapsed)
  collapsed.delete(id)
  return { ...tree, expanded, collapsed }
}

function foldRow(world: TerminalViewModel, current: ViewerState, row: TreeRow): ViewerState {
  if (row.expanded) {
    const collapsed = new Set(current.tree.collapsed).add(row.id)
    const expanded = new Set(current.tree.expanded)
    expanded.delete(row.id)
    return { ...current, tree: { ...current.tree, expanded, collapsed } }
  }
  const parent = world.elements.find(element => element.representationId === row.id)?.parent
  return parent == null ? current : { ...current, tree: { ...current.tree, cursor: parent } }
}

function openRow(world: TerminalViewModel, current: ViewerState, row: TreeRow): ViewerState {
  const element = world.elements.find(item => item.representationId === row.id)
  if (element === undefined) return current
  return goToChoice(world, current, element, {
    tree: row.hasChildren && !row.expanded ? expandRow(current.tree, row.id) : current.tree,
  })
}

/** Browsing a flow changes only the cursor; an explicit toggle opens its flow reader. */
export function reduceTree(world: TerminalViewModel, current: ViewerState, action: ViewerAction): ViewerState {
  const flows = world.flows
  const rows = treeRows(world, current)
  const ids = [...flows.map(flow => flow.id), ...rows.map(row => row.id)]
  if (ids.length === 0) return current
  // Without a cursor the first arrow lands on the first row.
  const index = ids.indexOf(current.tree.cursor ?? '')
  if (action === 'up' || action === 'down') {
    const next = ids[Math.max(0, Math.min(ids.length - 1, index + (action === 'down' ? 1 : -1)))]!
    return { ...current, tree: { ...current.tree, cursor: next } }
  }
  if (index < 0) return current
  if (index < flows.length) return action === 'enter' || action === 'toggle-selection'
    ? toggleFlow(current, ids[index]!) : current
  const cursor = rows[index - flows.length]!
  if (action === 'left') return foldRow(world, current, cursor)
  if (action === 'right') return { ...current, tree: expandRow(current.tree, cursor.id) }
  if (action === 'enter') return openRow(world, current, cursor)
  return current
}
