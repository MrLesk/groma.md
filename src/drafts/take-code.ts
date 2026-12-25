import { normalizeRepositoryPath } from '../architecture-markdown.ts'
import { requireUncurated } from '../curate.ts'
import type { CurationContext, DocumentWrite } from '../curate-rewrites.ts'
import { readDocument, withGromaCode } from '../markdown-emitter.ts'
import { storedRelationships } from '../relationship-markdown.ts'
import { changedRelationshipDocuments, placeRelationships, withStoredRelationships } from '../relationship-storage.ts'
import { sourceIndex } from '../source-index.ts'
import type { ArchitectureElement } from '../types.ts'

/** What the found parts change: the documents to write, and the found records whose place the planned part takes. */
export interface TakenOver {
  rewrites: DocumentWrite[]
  absorbed: ArchitectureElement[]
}

/** A name leads to nothing the last scan found. A new scan may find it, so the CLI scans once and asks again. */
export class NotFoundByScan extends Error {}

/** The component that a name leads to, by one of its files or its id. */
export function componentOf({ model, byId }: CurationContext, name: string): ArchitectureElement {
  const owner = sourceIndex(model.elements).owner(normalizeRepositoryPath(name)) ?? byId.get(name)
  if (owner === undefined) {
    throw new NotFoundByScan(`no scan found "${name}"; name a source file or the id of a found part, or see why a file is missing with groma view ${name}`)
  }
  return owner
}

/** The files a name stands for: the file itself, or every file of the component with this id. */
function filesOf(context: CurationContext, name: string): string[] {
  const file = normalizeRepositoryPath(name)
  const { id, code } = componentOf(context, name)
  if (code.some(reference => reference.file === file)) return [file]
  if (code.length === 0) throw new Error(`"${id}" owns no source file`)
  return code.map(reference => reference.file)
}

/**
 * Moves the named files out of the components that own them and into the planned component, with the relationships
 * that start in them. A component that keeps no file goes away.
 */
export async function takenCode(context: CurationContext, part: ArchitectureElement, record: DocumentWrite, found: readonly string[]): Promise<TakenOver> {
  const { model, records, repositoryRoot } = context
  const files = new Set(found.flatMap(name => filesOf(context, name)))
  const owners = model.elements.filter(element => element.code.some(reference => files.has(reference.file)))
  const absorbed = owners.filter(owner => owner.code.every(reference => files.has(reference.file)))
  for (const element of absorbed) await requireUncurated(context, element)

  const code = owners.flatMap(owner => owner.code.filter(reference => files.has(reference.file)))
  const elements = model.elements.filter(element => !absorbed.includes(element)).map(element => ({
    ...element, code: element === part ? code : element.code.filter(reference => !files.has(reference.file)),
  }))
  const texts = new Map<string, string>([[part.sourceFilename, withGromaCode(record.source, code)]])
  const text = async (filename: string): Promise<string> => texts.get(filename) ?? readDocument(repositoryRoot, filename)
  for (const owner of elements.filter(({ id }) => owners.some(before => before.id === id))) {
    texts.set(owner.sourceFilename, withGromaCode(await text(owner.sourceFilename), owner.code))
  }

  const rows = storedRelationships(records.documents, model.elements, (_code, filename, message) => {
    throw new Error(`${filename}: ${message}`)
  })
  const absorbedIds = new Set(absorbed.map(element => element.id))
  const absorbedFilenames = new Set(absorbed.map(element => element.sourceFilename))
  const placed = placeRelationships(rows.map(row => ({
    ...row,
    source: absorbedIds.has(row.source) ? part.id : row.source,
    target: absorbedIds.has(row.target) ? part.id : row.target,
    document: absorbedFilenames.has(row.document) ? part.sourceFilename : row.document,
  })), elements)
  const byId = new Map(elements.map(element => [element.id, element]))
  for (const [filename, outgoing] of changedRelationshipDocuments(rows, placed)) {
    if (!absorbedFilenames.has(filename)) texts.set(filename, withStoredRelationships(await text(filename), filename, outgoing, byId))
  }
  return { rewrites: [...texts].map(([filename, source]) => ({ sourceFilename: filename, destinationFilename: filename, source })), absorbed }
}
