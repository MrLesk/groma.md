import { existsSync } from 'node:fs'
import path from 'node:path'

import { annotateCurrentArchitecture } from './annotate.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { draftsAfterRemoval } from './drafts/part-ids.ts'
import { writeDraft } from './drafts/store.ts'
import { storedDrafts } from './drafts/stored-drafts.ts'
import { removeDocument } from './markdown-emitter.ts'
import { groupContext, leavingWrites, removeGroup, writeGroups, type GroupContext } from './group.ts'
import type { StructuralResult } from './curate.ts'
import { requireGromaMapping } from './okf-profile.ts'
import { unknownRecord } from './record-ids.ts'
import { storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { removeRelation } from './relation.ts'
import { removalBlocker } from './removable.ts'
import type { ArchitectureElement } from './types.ts'

function waitingRelationshipBlocker(
  repositoryRoot: string,
  element: ArchitectureElement,
  rows: readonly StoredRelationship[],
): string | undefined {
  const waiting = rows.filter(row => row.source !== element.id && !element.code.some(reference => reference.file === row.source))
  if (waiting.length === 0) return undefined
  if (waiting.some(row => existsSync(path.join(repositoryRoot, row.source)))) {
    return `cannot remove ${element.id}: detached source relationships are waiting here; run groma scan first`
  }
  const stale = waiting[0]!
  return `cannot remove ${element.id}: stale relationship ${stale.source} -> ${stale.target} is stored here; repoint it with groma edit relation or remove it with groma remove relation`
}

export interface RemoveInput {
  id: string
  /** The target id of the relationship from id to remove instead of the element itself. */
  relation?: string
}

async function removeElement(context: GroupContext, element: ArchitectureElement): Promise<void> {
  const { repositoryRoot, records, model } = context
  const document = records.documents.find(record => record.sourceFilename === element.sourceFilename)!
  const rows = storedRelationships([document], model.elements, (_code, filename, message) => {
    throw new Error(`${filename}: ${message}`)
  })
  const waitingBlocker = waitingRelationshipBlocker(repositoryRoot, element, rows)
  if (waitingBlocker !== undefined) throw new Error(waitingBlocker)
  // The group's link goes first: a failure between the two writes leaves an ungrouped component, never a dangling link.
  await writeGroups(context, await leavingWrites(context, [element.id]))
  await removeDocument(repositoryRoot, element.sourceFilename)
}

/** Removes eligible records; scanned components must have no remaining Code references. */
export async function removeThing(repositoryRoot: string, { id, relation }: RemoveInput): Promise<string | StructuralResult> {
  if (relation !== undefined) return removeRelation(repositoryRoot, { source: id, target: relation })
  const records = await loadArchitecture(repositoryRoot)
  const flowDoc = records.flows.find(document => requireGromaMapping(document.frontmatter, document.sourceFilename).id === id)
  if (flowDoc !== undefined) {
    await removeDocument(repositoryRoot, flowDoc.sourceFilename)
    return id
  }
  const model = buildArchitectureModel(records.documents)
  const context = groupContext(repositoryRoot, records, model)
  const element = model.elements.find(candidate => candidate.id === id)
  const group = context.groups.find(candidate => candidate.id === id)
  const removed = element ?? group
  if (removed === undefined) throw new Error(unknownRecord(records, model, id))

  const world = annotateCurrentArchitecture(records, { model })
  const blocker = removalBlocker(world, id)
  if (blocker !== undefined) throw new Error(blocker)
  if (element !== undefined) await removeElement(context, element)
  if (group !== undefined) await removeGroup(context, group)
  const { current } = storedDrafts(records, model, context.groups)
  for (const draft of draftsAfterRemoval(world.drafts, removed)) await writeDraft(repositoryRoot, draft, current)
  return id
}
