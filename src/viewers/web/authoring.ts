import type { StoreDrawingInput } from '../../drafts/store.ts'
import type { AnnotatedArchitectureModel, RelationshipConnection } from '../../types.ts'
import type { WebDataSource } from './data.ts'
import type { DraftWrites, FlowWrites, GroupWrites, PaneWrites, RelationWrites, SelectionWrites } from './organisms/writes.ts'

/** The stored row that a pane edits or removes: its ends as the connection shows them, and the document that stores it. */
export function relationRowInput(connection: RelationshipConnection): {
  id: string
  relation: string
  relationProject?: string
  relationSuperproject?: string
} {
  const row = { id: connection.source, relation: connection.target }
  const owner = connection.storedIn
  if (owner === undefined) return row
  if ('project' in owner) return { ...row, relationProject: owner.project }
  return { ...row, relationSuperproject: owner.superproject }
}

export interface AuthoringDependencies {
  /** True on the current revision of a live map, the only place writes are offered. */
  live: () => boolean
  world: () => AnnotatedArchitectureModel
  repaint: () => void
  /** Empties the selection. */
  deselect: () => void
  /** Selects an element as a click on the map would: the camera stays where it is. */
  select: (id: string) => void
  /** Shows the stored world, so that a write sees its own result without waiting for the live update. */
  showStoredWorld: () => Promise<void>
}

/**
 * The write hooks for the pane of an element, relationship, group, flow, draft, or selection of elements. What only a
 * draft plans has no record of its own to write, so it gets none.
 */
export function createAuthoring(data: WebDataSource, deps: AuthoringDependencies) {
  const { add, approve, edit, remove, storeDrawing: store } = data

  /** True for the id of a part, group or flow that a draft plans. */
  function hasNoRecord(id: string): boolean {
    const { elements, groups, flows } = deps.world()
    return [...elements, ...groups, ...flows].some(item => item.id === id && item.draft !== undefined)
  }

  /**
   * Several elements share one edit with no opening values to check. Only components can group or combine.
   * The selection names elements by the ids the map shows, which on the current revision are their stored ids.
   */
  function selectionWrites(ids: readonly string[]): SelectionWrites | undefined {
    if (!deps.live() || edit === undefined || ids.some(hasNoRecord)) return undefined
    const members = deps.world().elements.filter(element => ids.includes(element.id))
    if (members.length !== ids.length) return undefined
    const [id, ...alsoIds] = ids
    const writes: SelectionWrites = {
      onRead: deps.repaint,
      onEdit: changes => edit({ id, alsoIds, ...changes }),
    }
    if (add !== undefined && members.every(member => member.kind === 'component')) {
      writes.components = {
        // The group's id is not used: the pane returns to the selection of several.
        onGroup: async name => { await add({ thing: 'group', name, members: [...ids] }) },
        onCombine: survivor => edit({ id: survivor, combine: ids.filter(id => id !== survivor) }),
      }
    }
    return writes
  }

  /**
   * Returns an element's pane to reading once a write view closes. After Add component it gets the new
   * component's id and selects it. The map does not have that component when another revision was opened
   * while the write ran: the pane then reads what it shows.
   */
  function readPane(created?: string): void {
    const shown = created !== undefined && deps.live()
      && deps.world().elements.some(element => element.representationId === created)
    if (shown) deps.select(created)
    else deps.repaint()
  }

  /** The hooks of one element's pane. A pane that shows no stored element, such as a placement group, gets none. */
  function paneWrites(selectedId: string | undefined): PaneWrites {
    if (!deps.live() || selectedId === undefined || hasNoRecord(selectedId)) return {}
    return {
      onRead: readPane,
      ...(add === undefined ? {} : {
        // Resolves to the new component's id once the map shows it, so that the pane can select it.
        onAddComponent: async input => {
          const id = await add({ thing: 'component', parent: selectedId, ...input })
          // The component is stored by now. A failed read must not report the write as failed, or a second
          // press of Add would store it twice. The live update brings the world later.
          await deps.showStoredWorld().catch(() => {})
          return id
        },
      }),
      ...(remove === undefined ? {} : { onRemove: () => remove({ id: selectedId }) }),
      ...(edit === undefined ? {} : {
        onEdit: (input, original) => edit({ id: selectedId, ...input, original }),
        parents: deps.world().elements.filter(element => element.kind === 'container' && element.draft === undefined)
          .map(element => ({ id: element.id, title: element.title }))
          .sort((left, right) => left.title.localeCompare(right.title) || left.id.localeCompare(right.id)),
      }),
    }
  }

  /** A flow's pane saves its changed wording and tags with one edit of the flow's id. */
  function flowWrites(id: string): FlowWrites | undefined {
    if (!deps.live() || edit === undefined || hasNoRecord(id)) return undefined
    return { onRead: deps.repaint, onEdit: (changes, original) => edit({ id, ...changes, original }) }
  }

  /** A group's pane saves the same way. Remove deletes the group's document; the next world update empties the selection. */
  function groupWrites(id: string): GroupWrites | undefined {
    if (!deps.live() || edit === undefined || hasNoRecord(id)) return undefined
    return {
      onRead: deps.repaint,
      onEdit: (changes, original) => edit({ id, ...changes, original }),
      ...(remove === undefined ? {} : { onRemove: () => remove({ id }) }),
    }
  }

  function draftWrites(id: string): DraftWrites | undefined {
    if (!deps.live() || approve === undefined) return undefined
    return { onRead: deps.repaint, onApprove: plan => approve({ id, plan }) }
  }

  function relationWrites(connection: RelationshipConnection): RelationWrites {
    if (!deps.live()) return {}
    const row = relationRowInput(connection)
    return {
      onRead: deps.repaint,
      ...(edit === undefined ? {} : { onEdit: (input, original) => edit({ ...row, ...input, original }) }),
      // A relationship's id is its position among the relationships. Once one is removed that id names
      // another relationship, so the selection is emptied instead of following it.
      ...(remove === undefined ? {} : { onRemove: () => remove(row).then(deps.deselect) }),
    }
  }

  /** Resolves to the draft's id once the page has the stored map. It is stored by then, also when that read fails. */
  const storeDrawing = store === undefined ? undefined : async (input: StoreDrawingInput): Promise<string> => {
    const id = await store(input)
    await deps.showStoredWorld().catch(() => {})
    return id
  }

  return { paneWrites, relationWrites, groupWrites, flowWrites, draftWrites, selectionWrites, storeDrawing }
}
