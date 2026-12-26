import { connectionBetween, plannedPart, withConnection, withFacts, withoutConnection, withoutPart } from '../../../drafts/edit.ts'
import { givesId } from '../../../naming.ts'
import type { AnnotatedRelationship, PlannedPart } from '../../../types.ts'
import { kindLabel } from '../../atoms/kind.ts'
import { node, paintPaneTitle } from '../atoms/text.ts'
import { createDraftPane, endsText, type DraftReading } from '../draft/pane.ts'
import { primarySelection, type Selection } from '../selection.ts'
import { createFactsForm, type Fact } from './facts-form.ts'
import { groupsBeside, intoGroup } from './grouping.ts'
import type { DrawingSession, Step, Version } from './session.ts'

export interface PaneActions {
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
  /** The step that takes it away. The draft itself has none. */
  removal?: Step
}

/** The pane while a person draws: the facts of what they drew are fields in it. */
export function createDrawingPane(host: HTMLElement, { take, rename }: PaneActions) {
  const form = createFactsForm()
  const contents = node('div')
  const draftPane = createDraftPane()

  function groupFact(part: PlannedPart, session: DrawingSession): Fact {
    const groups = groupsBeside(part, session.now)
    return {
      name: 'group', label: 'Group', value: groups.find(({ id }) => id === part.group)?.title ?? '', known: groups.map(({ title }) => title),
      store: name => { if (name === '' || givesId(name)) take(intoGroup(part, name, session.now, session.nextId)) },
    }
  }

  function partShown(part: PlannedPart, session: DrawingSession): Shown {
    const { id, kind, external, title, description = '', technology = '' } = part
    const change = (facts: Parameters<typeof withFacts>[2]): void => take(draft => withFacts(draft, id, facts))
    const facts: Fact[] = [
      { name: 'title', label: 'Name', value: title, store: text => rename(id, text) },
      { name: 'description', label: 'What it does', value: description, size: 'sentence', store: text => change({ description: text }) },
    ]
    if (kind === 'container' || kind === 'component') {
      facts.push({ name: 'technology', label: 'Technology', value: technology, store: text => change({ technology: text }) })
    }
    if (kind === 'component') facts.push(groupFact(part, session))
    const label = kind === 'group' ? 'Group' : kindLabel(kind, external)
    return { id, meta: `New ${label.toLowerCase()}`, title, facts, removal: draft => withoutPart(draft, id) }
  }

  function connectionShown(connection: AnnotatedRelationship, { world }: Version): Shown {
    const store = (description: string): void => take(draft => withConnection(draft, connection, { description }))
    return {
      id: `${connection.source} ${connection.target}`, meta: 'New connection', title: endsText(connection, world),
      facts: [{ name: 'description', label: 'What happens', value: connection.description, size: 'sentence', store }],
      removal: draft => withoutConnection(draft, connection),
    }
  }

  function draftShown({ draft, world }: Version, reading: DraftReading): Shown {
    const store = (outcome: string): void => take(before => ({ ...before, outcome }))
    return {
      id: draft.id, meta: 'Draft', title: draft.title || 'New draft',
      facts: [{ name: 'outcome', label: 'What it is for', value: draft.outcome, size: 'text', store }],
      contents: draftPane.contents(draft, world, reading),
    }
  }

  function shownFor(selection: Selection, session: DrawingSession, reading: DraftReading): Shown | undefined {
    const { draft, world } = session.now
    const id = primarySelection(selection)
    if (id === draft.id) return draftShown(session.now, reading)
    const part = plannedPart(draft, id)
    if (part !== undefined) return partShown(part, session)
    const connection = world.relationships.find(relationship => relationship.id === id)
    const isDrawn = connection !== undefined && connectionBetween(draft, connection) !== undefined
    return isDrawn ? connectionShown(connection, session.now) : undefined
  }

  return {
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
      form.paint(shown.id, shown.facts, removal && (() => take(removal)))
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
  #details .draw-form .chrome-button { align-self: start; }
`
