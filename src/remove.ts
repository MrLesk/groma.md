import { existsSync } from 'node:fs'
import path from 'node:path'

import { buildArchitectureModel, draftRecordOf } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { annotateArchitecture } from './core.ts'
import {
  readDocument,
  removeDocument,
  withGromaField,
  writeDocument,
} from './markdown-emitter.ts'
import { groupContext, leavingWrites, removeGroup, writeGroups } from './group.ts'
import type { StructuralResult } from './curate.ts'
import { requireGromaMapping } from './okf-profile.ts'
import { storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { removeRelation } from './relation.ts'
import { draftRemovalBlocker, removalBlocker } from './removable.ts'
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

/** Removes eligible records; scanned components must have no remaining Code references. */
export async function removeThing(repositoryRoot: string, { id, relation }: RemoveInput): Promise<string | StructuralResult> {
  if (relation !== undefined) return removeRelation(repositoryRoot, { source: id, target: relation })
  const records = await loadArchitecture(repositoryRoot)
  const flowDoc = records.flows.find(document => requireGromaMapping(document.frontmatter, document.sourceFilename).id === id)
  if (flowDoc !== undefined) {
    await removeDocument(repositoryRoot, flowDoc.sourceFilename)
    return id
  }
  const graph = annotateArchitecture(records)
  const model = buildArchitectureModel(records.documents)
  const context = groupContext(repositoryRoot, records, model)
  const element = model.elements.find(candidate => candidate.id === id)
  if (element !== undefined) {
    const blocker = removalBlocker(graph, id)
    if (blocker !== undefined) throw new Error(blocker)
    const document = records.documents.find(record => record.sourceFilename === element.sourceFilename)!
    const rows = storedRelationships([document], model.elements, (_code, filename, message) => {
      throw new Error(`${filename}: ${message}`)
    })
    const waitingBlocker = waitingRelationshipBlocker(repositoryRoot, element, rows)
    if (waitingBlocker !== undefined) throw new Error(waitingBlocker)
    // The group's link goes first: a failure between the two writes leaves an ungrouped component, never a dangling link.
    await writeGroups(context, await leavingWrites(context, [element.id]))
    await removeDocument(repositoryRoot, element.sourceFilename)
    return id
  }
  const group = context.groups.find(candidate => candidate.id === id)
  if (group !== undefined) return removeGroup(context, group)

  const record = records.drafts.map(draftRecordOf).find(candidate => candidate.id === id)
  if (record === undefined) throw new Error(`unknown id "${id}"`)
  const blocker = draftRemovalBlocker(graph, id)
  if (blocker !== undefined) throw new Error(blocker)
  for (const touched of model.elements.filter(candidate => candidate.draft === id)) {
    const source = await readDocument(repositoryRoot, touched.sourceFilename)
    await writeDocument(repositoryRoot, touched.sourceFilename, withGromaField(source, 'draft', undefined))
  }
  await removeDocument(repositoryRoot, record.sourceFilename)
  return id
}
