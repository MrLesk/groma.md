import { drawnId, emptyDraft, isSamePlan } from '../../../drafts/edit.ts'
import { withDraft } from '../../../drafts/graph.ts'
import { settledPlaces } from '../../../sheet/drafts/places.ts'
import { measuredSheetScene } from '../../../sheet/scene.ts'
import type { SheetScene } from '../../../sheet/types.ts'
import type { AnnotatedArchitectureModel, ArchitectureDraft, PlannedPart } from '../../../types.ts'

/** The map that a drawing begins on. */
export interface StoredMap {
  world: AnnotatedArchitectureModel
  sheet: SheetScene
}

/** One version of a draft, with the map that shows it. */
export interface Version extends StoredMap {
  draft: ArchitectureDraft
}

/** A step of drawing: it takes a draft and answers with the next one. `src/drafts/edit.ts` has the steps. */
export type Step = (draft: ArchitectureDraft) => ArchitectureDraft

export type DrawingSession = ReturnType<typeof createDrawingSession>

/**
 * One drawing, from the first part until Save or Cancel: the draft as it is now, and every version before it. Nothing is
 * stored here. Without `opened` it begins a new draft.
 */
export function createDrawingSession(stored: StoredMap, opened?: ArchitectureDraft) {
  // Groma may have arranged an opened draft. From here on every part has a place, so no step moves the others.
  let now: Version = opened === undefined ? { ...stored, draft: emptyDraft(drawnId(0)) }
    : { ...stored, draft: { ...opened, places: settledPlaces(stored.world, opened.id) } }
  let past: Version[] = []
  let future: Version[] = []
  let ids = 0
  // Reviewing an automatic name belongs to this drawing, outside the undo history and the saved draft.
  const defaultNames = new Set<string>()

  function versionOf(next: ArchitectureDraft, arrival: string | undefined): Version {
    const draft = {
      ...next,
      places: settledPlaces(withDraft(stored.world, next), next.id, arrival),
      // Approved is exactly what was approved. Moving a part changes nothing about it.
      approved: opened?.approved === true && isSamePlan(opened, next),
    }
    const world = withDraft(stored.world, draft)
    return { draft, world, sheet: measuredSheetScene(world).scene }
  }

  function step(from: Version[], to: Version[]): void {
    const next = from.pop()
    if (next === undefined) return
    to.push(now)
    now = next
  }

  return {
    opened,
    defaultNames,
    get now(): Version { return now },
    get canUndo(): boolean { return past.length > 0 },
    get canRedo(): boolean { return future.length > 0 },
    /** An id for a new part. */
    nextId: (): string => drawnId(++ids),
    /** Takes one step. `arrival` is what the person puts down with it: the rest of the draft makes room for that. */
    take(change: Step, arrival?: string, missing: readonly PlannedPart[] = []): void {
      const next = versionOf(change(now.draft), arrival)
      for (const { id } of missing) defaultNames.add(id)
      past = [...past, now]
      future = []
      now = next
    },
    undo: () => step(past, future),
    redo: () => step(future, past),
  }
}
