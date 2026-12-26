import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { openDrafts } from './drafts/store.ts'
import { draftsIn } from './drafts/stored-drafts.ts'
import { draftPageText } from './drafts/write-page.ts'
import { withElementLinks } from './element-links.ts'
import { stepsSection } from './flow-authoring.ts'
import { membersSection } from './group.ts'
import { readDocument, writeDocument } from './markdown-emitter.ts'
import { relationshipSections } from './relationship-storage.ts'
import type { ArchitectureDocument } from './types.ts'

/** Each page that shows a title, an id or a surface that has changed, written again as Groma stores it now. */
async function relinkDrafts(repositoryRoot: string): Promise<string[]> {
  const stored = await openDrafts(repositoryRoot)
  const written: string[] = []
  for (const [index, draft] of draftsIn(stored).entries()) {
    if (draft.problem !== undefined) continue
    const text = draftPageText(draft, stored.current)
    if (text === stored.records[index]!.markdown) continue
    await writeDocument(repositoryRoot, draft.sourceFilename, text)
    written.push(draft.sourceFilename)
  }
  return written
}

/**
 * The links that group members, relationship rows, flow steps and draft pages keep to an element show its title
 * and carry its id. Once a new title or id is stored, every record that links the element has those links
 * written again. Only the text and the title of links change, never a target, so what loads stays the
 * same. Returns the records written.
 */
export async function relinkElement(repositoryRoot: string, elementId: string): Promise<string[]> {
  const records = await loadArchitecture(repositoryRoot)
  const element = buildArchitectureModel(records.documents).elements.find(candidate => candidate.id === elementId)!
  const kept: [readonly ArchitectureDocument[], ReadonlySet<string>][] = [
    [records.documents, relationshipSections],
    [records.flows, stepsSection],
    [records.groups, membersSection],
  ]
  const written: string[] = []
  for (const [stored, sections] of kept) {
    for (const record of stored) {
      const before = await readDocument(repositoryRoot, record.sourceFilename)
      const source = withElementLinks(before, record.sourceFilename, sections, [element])
      if (source === before) continue
      await writeDocument(repositoryRoot, record.sourceFilename, source)
      written.push(record.sourceFilename)
    }
  }
  return records.drafts.length === 0 ? written : [...written, ...await relinkDrafts(repositoryRoot)]
}
