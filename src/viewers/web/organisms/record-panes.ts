import type { AnnotatedArchitectureModel } from '../../../types.ts'
import type { FlowRef } from '../../flows.ts'
import type { createAuthoring } from '../authoring.ts'
import { createDraftPane } from '../draft/pane.ts'
import { paintFlowDetails } from '../flow/reader.ts'
import { primarySelection, selectedArchitecture, selectedDraft, type Selection } from '../selection.ts'
import { paintGroup } from './group-details.ts'
import { paintRelationship } from './relationship-details.ts'
import { paintSelection } from './selection-details.ts'

interface RecordPanesDependencies {
  host: HTMLElement
  writes: Pick<ReturnType<typeof createAuthoring>, 'draftWrites' | 'flowWrites' | 'groupWrites' | 'relationWrites' | 'selectionWrites'>
  onSelect: (id: string, additive?: boolean) => void
  onStep: (step: number | undefined) => void
  onToggleFlow: (flow: FlowRef) => void
  onToggleTag: (tag: string) => void
}

/** What is lit on the map besides the selection. */
interface Lit {
  activeFlows: readonly FlowRef[]
  focusTags: readonly string[]
}

/** The panes of a draft, a flow, a group, several elements and a relationship. An element's pane is `paintDetails`. */
export function createRecordPanes({ host, writes, onSelect, onStep, onToggleFlow, onToggleTag }: RecordPanesDependencies) {
  const draftPane = createDraftPane()

  function paintDraft(selection: Selection, world: AnnotatedArchitectureModel, { activeFlows }: Lit): boolean {
    const draft = selectedDraft(selection, world)
    if (draft === undefined) return false
    draftPane.paint(host, draft, world, { onSelect, activeFlows, onToggleFlow }, writes.draftWrites(draft.id))
    return true
  }

  function paintFlow(selection: Selection, world: AnnotatedArchitectureModel, { activeFlows, focusTags }: Lit): boolean {
    const active = activeFlows.at(-1)
    const flow = selection.kind === 'flow' ? world.flows.find(({ id }) => id === selection.id) : undefined
    if (flow === undefined || active === undefined) return false
    paintFlowDetails(host, flow, active, world, { onStep, onInspect: onSelect, focusTags, onToggleTag }, writes.flowWrites(flow.id))
    return true
  }

  function paintArchitecture(selection: Selection, world: AnnotatedArchitectureModel, { focusTags }: Lit): boolean {
    const ids = selectedArchitecture(selection)
    const primary = primarySelection(selection)
    const group = world.groups.find(({ id }) => id === primary)
    if (group !== undefined) {
      paintGroup(host, group, world, onSelect, focusTags, onToggleTag, writes.groupWrites(group.id))
      return true
    }
    if (paintSelection(host, ids, world, onSelect, writes.selectionWrites(ids))) return true
    const relationship = world.relationships.find(({ id }) => id === primary)
    if (relationship === undefined) return false
    paintRelationship(host, relationship, world, onSelect, writes.relationWrites)
    return true
  }

  return {
    /** Paints the pane of the selection. Answers false for a selection whose pane is painted elsewhere. */
    paint(selection: Selection, world: AnnotatedArchitectureModel, lit: Lit): boolean {
      return paintDraft(selection, world, lit) || paintFlow(selection, world, lit) || paintArchitecture(selection, world, lit)
    },
  }
}
