import type { AnnotatedArchitectureModel, AnnotatedElement, ArchitectureDraft, DraftPart, ExistingPart, PlannedPart } from '../types.ts'

/** What a draft says about a part: it is planned, planned and approved, it changes, or it goes away. */
export type DraftMark = 'drafted' | 'approved' | 'changes' | 'goes'

/** True for a part that only a draft knows, so maps draw it in dashes. */
export function isPlanned(mark: DraftMark | undefined): boolean {
  return mark === 'drafted' || mark === 'approved'
}

/** What a draft says about one part it names. A surface for new parts and a part that was built have no mark. */
function markOf(part: DraftPart, approved: boolean): DraftMark | undefined {
  if (part.state === 'planned') return approved ? 'approved' : 'drafted'
  if (part.state === 'current' && part.change !== undefined) return 'changes'
  return part.state === 'leaving' ? 'goes' : undefined
}

/** A part that goes away goes, whatever else is said about it. Of all other marks the first one stays. */
function addMark(marks: Map<string, DraftMark>, id: string, mark: DraftMark): void {
  if (mark === 'goes' || !marks.has(id)) marks.set(id, mark)
}

/** What one draft says about its parts. A part that exists has no mark unless the draft changes it or takes it away. */
export function marksOf({ parts, approved }: ArchitectureDraft, elements: readonly AnnotatedElement[]): Map<string, DraftMark> {
  const marks = new Map<string, DraftMark>()
  // What stands on a part goes away with it.
  const childrenOf = new Map(elements.map(element => [element.id, element.children]))
  const goes = (id: string): void => {
    addMark(marks, id, 'goes')
    childrenOf.get(id)?.forEach(goes)
  }
  for (const part of parts) {
    if (part.state === 'gone') continue
    const mark = markOf(part, approved)
    if (mark === 'goes') goes(part.id)
    else if (mark !== undefined) addMark(marks, part.id, mark)
  }
  return marks
}

/** A draft that speaks about a part. Its `mark` is missing once the part is built. */
export interface DraftAboutPart {
  id: string
  title: string
  mark?: DraftMark
  /** What the draft changes about the part, or why it goes away, in the author's words. */
  change?: string
}

/** The drafts that plan a part, had it built, change it or take it away. One that only builds on it says nothing about it. */
export function draftsAbout(id: string, drafts: readonly ArchitectureDraft[]): DraftAboutPart[] {
  return drafts.flatMap(({ id: draft, title, approved, parts }) => {
    const part = parts.find((candidate): candidate is PlannedPart | ExistingPart => candidate.state !== 'gone' && candidate.id === id)
    if (part === undefined) return []
    const mark = markOf(part, approved)
    if (mark === undefined && part.state !== 'built') return []
    return [{
      id: draft, title, ...(mark === undefined ? {} : { mark }),
      ...(part.state === 'planned' || part.change === undefined ? {} : { change: part.change }),
    }]
  })
}

/** What all drafts say, by part. */
export function draftMarks({ elements, groups, drafts }: AnnotatedArchitectureModel): Map<string, DraftMark> {
  const marks = new Map<string, DraftMark>()
  for (const draft of drafts) for (const [id, mark] of marksOf(draft, elements)) addMark(marks, id, mark)
  // A map exported by tag can hold a planned part without the page of its draft.
  for (const { id, draft, approved } of [...elements, ...groups]) if (draft !== undefined) addMark(marks, id, approved ? 'approved' : 'drafted')
  return marks
}
