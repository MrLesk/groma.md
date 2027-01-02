import { connectionBetween, plannedPart, withConnection, withFacts, withoutConnection, withoutPart } from '../../../drafts/edit.ts'
import { draftState } from '../../../drafts/progress.ts'
import type { AnnotatedRelationship, ArchitectureDraft, PlannedPart } from '../../../types.ts'
import { kindLabel } from '../../atoms/kind.ts'
import { node, paintPaneTitle } from '../atoms/text.ts'
import { createDraftPane, endsText, type DraftReading } from '../draft/pane.ts'
import { primarySelection, type Selection } from '../selection.ts'
import { createFactsForm, type Fact } from './facts-form.ts'
import { groupsBeside, intoGroup } from './grouping.ts'
import type { DrawingSession, Step, Version } from './session.ts'

export interface PaneActions {
  preview(changed: boolean): void
  take(step: Step): void
  rename(id: string, title: string): void
}

interface Shown {
  id: string
  /** The line above the title. */
  meta: string
  title: string
  facts: Fact[]
  /** What is listed below the facts. */
  contents?: HTMLElement[]
  removal?: { label: string; step: Step }
}

/** Preview the same edit that Delete will make, including flows and any group left empty. */
function deletion(before: ArchitectureDraft, kind: string, step: Step, part?: PlannedPart) {
  const after = step(before)
  const affected = [kind]
  function include(count: number, noun: string): void {
    if (count > 0) affected.push(`${count} ${noun}${count === 1 ? '' : 's'}`)
  }
  if (part !== undefined) {
    const others = before.parts.length - after.parts.length - 1
    if (part.group !== undefined && others > 0) affected.push('its empty group')
    else include(others, 'contained part')
    include(before.connections.length - after.connections.length, 'connection')
  }
  include(before.flows.length - after.flows.length, 'flow')
  return { label: `Delete ${new Intl.ListFormat('en').format(affected)}`, step }
}

/** The pane while a person draws: the facts of what they drew are fields in it. */
export function createDrawingPane(host: HTMLElement, { take, rename, preview }: PaneActions) {
  const form = createFactsForm(preview)
  const contents = node('div')
  const draftPane = createDraftPane()

  function groupFact(part: PlannedPart, session: DrawingSession): Fact {
    const groups = groupsBeside(part, session.now)
    return {
      name: 'group', label: 'Group', value: groups.find(({ id }) => id === part.group)?.title ?? '', known: groups.map(({ title }) => title),
      change: name => take(intoGroup(part, name, session.now, session.nextId)),
    }
  }

  function partShown(part: PlannedPart, session: DrawingSession): Shown {
    const { id, kind, external, title, description = '', technology = '' } = part
    const set = (facts: Parameters<typeof withFacts>[2]): void => take(draft => withFacts(draft, id, facts))
    const facts: Fact[] = [
      { name: 'title', label: 'Name', value: title, change: text => rename(id, text) },
      { name: 'description', label: 'What it does', value: description, size: 'sentence', change: text => set({ description: text }) },
    ]
    if (kind === 'container' || kind === 'component') {
      facts.push({ name: 'technology', label: 'Technology', value: technology, change: text => set({ technology: text }) })
    }
    if (kind === 'component') facts.push(groupFact(part, session))
    const label = kind === 'group' ? 'group' : kindLabel(kind, external).toLowerCase()
    session.defaultNames.delete(id)
    return { id, meta: `New ${label}`, title, facts, removal: deletion(session.now.draft, label, draft => withoutPart(draft, id), part) }
  }

  function connectionShown(connection: AnnotatedRelationship, { world, draft }: Version): Shown {
    const change = (description: string): void => take(draft => withConnection(draft, connection, { description }))
    return {
      id: `${connection.source} ${connection.target}`, meta: 'New connection', title: endsText(connection, world),
      facts: [{ name: 'description', label: 'What happens', value: connection.description, size: 'sentence', change }],
      removal: deletion(draft, 'connection', before => withoutConnection(before, connection)),
    }
  }

  function draftShown(session: DrawingSession, reading: DraftReading): Shown {
    const { draft, world } = session.now
    const change = (outcome: string): void => take(before => ({ ...before, outcome }))
    return {
      id: draft.id, meta: 'Draft', title: draft.title || 'New draft',
      facts: [{ name: 'outcome', label: 'What it is for', value: draft.outcome, size: 'text', change }],
      contents: draftPane.contents(draft, world, reading, session.opened === undefined || session.canUndo, session.defaultNames),
    }
  }

  function shownFor(selection: Selection, session: DrawingSession, reading: DraftReading): Shown | undefined {
    const { draft, world } = session.now
    const id = primarySelection(selection)
    if (id === draft.id) return draftShown(session, reading)
    const part = plannedPart(draft, id)
    if (part !== undefined) return partShown(part, session)
    const connection = world.relationships.find(relationship => relationship.id === id)
    const isDrawn = connection !== undefined && connectionBetween(draft, connection) !== undefined
    return isDrawn ? connectionShown(connection, session.now) : undefined
  }

  return {
    preview(session: DrawingSession, changed: boolean): void {
      const state = contents.querySelector('.draft-state .state')
      if (!state || !session.opened || session.canUndo) return
      const { draft, world } = session.now
      state.textContent = changed ? 'Unsaved' : draftState(draft, world.elements)
      const hint = contents.querySelector<HTMLElement>('.draft-linking')
      if (hint) hint.hidden = changed
    },
    /** Nothing can be written while the drawing is being stored. */
    wait(isSaving: boolean): void { form.element.inert = isSaving },
    /** Paints what this draft plans. Answers false for everything else, which a person can only read. */
    paint(selection: Selection, session: DrawingSession, reading: DraftReading): boolean {
      const shown = shownFor(selection, session, reading)
      if (shown === undefined) return false
      host.querySelector('.meta')!.textContent = shown.meta
      paintPaneTitle(host.querySelector('h1')!, shown.title)
      host.querySelector('.tabs')!.replaceChildren()
      const { removal } = shown
      form.paint(shown.id, shown.facts, removal && { label: removal.label, run: () => take(removal.step) })
      contents.replaceChildren(...shown.contents ?? [])
      const body = host.querySelector('.body')!
      // The form stays where it is, so that the field a person writes in keeps the focus.
      if (form.element.parentElement !== body) body.replaceChildren(form.element, contents)
      return true
    },
  }
}

export const drawingPaneCss = `
  #details .draw-form { flex: none; gap: 14px; margin-bottom: 18px; }
  #details .draw-form textarea { min-height: 84px; }
  #details .draw-form .chrome-button { align-self: start; height: auto; min-height: 32px; white-space: normal; overflow-wrap: anywhere; }
  #details .draw-group { display: grid; gap: 6px; min-width: 0; }
  #details .draw-form .chrome-button[hidden] { display: none; }
`
