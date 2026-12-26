import { architectureElementPath } from '../architecture-path.ts'
import { GromaFileSystem } from '../groma-filesystem.ts'
import { recordText, writeDocument } from '../markdown-emitter.ts'
import type { LoadedSlice } from '../supergraph.ts'
import type { PlannedForFlows } from '../supergraph-flows.ts'
import { splitSupergraphId } from '../supergraph-id.ts'
import { aliasedSuperElements, readRelationshipsFile, toPosixRelative, type LoadedSuperproject } from '../supergraph-links.ts'
import { storedOwner } from '../supergraph-row-blockers.ts'
import type { ArchitectureDraft } from '../types.ts'
import { oldDraftRows } from './old-records.ts'
import type { StoredDrafts } from './stored-drafts.ts'
import { addOldRow, UNNAMED_DRAFT, pageForOldRecords, withoutDraftRows } from './upgrade.ts'
import { draftPageText } from './write-page.ts'

/*
 * What a superproject of groma 1.0.0 stored itself about drafts: planned connections between its projects, as rows of
 * its relationships.md, and flows that lead over what is only planned. upgrade.ts converts what each project stores.
 */

/** Turns the planned rows of a superproject into lines of a page, which an architecture write also saves. */
export async function withOldRowsOnPage(
  { root, linkIndex }: LoadedSuperproject, stored: StoredDrafts, pendingUpgrades?: Array<() => Promise<void>>,
): Promise<StoredDrafts> {
  const document = await readRelationshipsFile(root)
  const rows = document === undefined ? [] : oldDraftRows([document], aliasedSuperElements(linkIndex))
  if (document === undefined || rows.length === 0) return stored
  const page = pageForOldRecords(UNNAMED_DRAFT.id, root, stored)
  for (const row of rows) addOldRow(page, row, storedOwner(linkIndex, row.source), storedOwner(linkIndex, row.target))
  const record = { sourceFilename: page.sourceFilename, markdown: draftPageText(page, stored.current) }
  const filesystem = GromaFileSystem.open(root)
  await filesystem.withRead(async underWriteLock => {
    if (!underWriteLock) return
    const exists = stored.records.some(page => page.sourceFilename === record.sourceFilename)
    if (!exists) filesystem.requireVacant(record.sourceFilename)
    const save = async () => {
      await writeDocument(root, record.sourceFilename, record.markdown)
      await writeDocument(root, document.sourceFilename, withoutDraftRows(await recordText(root, document)))
    }
    if (pendingUpgrades) pendingUpgrades.push(save)
    else await save()
  })
  return { ...stored, records: [...stored.records.filter(other => other.sourceFilename !== record.sourceFilename), record] }
}

/**
 * What the drafts of a combined map only plan, so that an old flow over it is left out instead of stopping the map.
 * The link of a step leads to the file that the planned part had, which is where its record will be.
 */
export function plannedForFlows(
  { root, linkIndex }: LoadedSuperproject, slices: readonly LoadedSlice[], drafts: readonly ArchitectureDraft[],
): PlannedForFlows {
  const filenames = new Map([...linkIndex.byId.values()].map(({ id, sourceFilename }) => [id, sourceFilename]))
  const elements = drafts.flatMap(({ parts, project }) => {
    const slice = slices.find(({ key }) => key === (project?.projectKey ?? 'root'))
    if (slice === undefined) return []
    const folder = toPosixRelative(root, GromaFileSystem.open(slice.root).absolute())
    // A page names a surface before what stands on it.
    return parts.flatMap(part => {
      if (part.state !== 'planned' || part.kind === 'group') return []
      const { id, kind, external, parentId } = part
      const sourceFilename = architectureElementPath({
        root: folder, kind, id: splitSupergraphId(id).localId, external, parentSourceFilename: filenames.get(parentId ?? ''),
      })
      filenames.set(id, sourceFilename)
      return [{ id, sourceFilename }]
    })
  })
  return { elements, connections: drafts.flatMap(draft => draft.connections) }
}
