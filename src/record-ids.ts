import { idsInUse, resolvePages, storedDrafts } from './drafts/stored-drafts.ts'
import { isReservedId, kebabCase } from './naming.ts'
import type { ArchitectureModel, ArchitectureRecords } from './types.ts'

/** Every id a project uses, with what holds it: its records, and the parts that its drafts plan. */
export function takenIds(records: ArchitectureRecords, model: ArchitectureModel): ReadonlyMap<string, string> {
  const stored = storedDrafts(records, model)
  return idsInUse(stored, resolvePages(stored).map(page => page.draft))
}

/** Why a new record cannot take this id: something holds it, or it is reserved. */
export function idConflict(records: ArchitectureRecords, model: ArchitectureModel, id: string): string | undefined {
  const holder = takenIds(records, model).get(id)
  if (holder !== undefined) return `id "${id}" already exists: it is ${holder}`
  if (isReservedId(id)) return `"${id}" is reserved for a Groma document or command`
  return undefined
}

/** Why a command that changes one record cannot change this id: only a draft page knows it, or nothing does. */
export function unknownRecord(records: ArchitectureRecords, model: ArchitectureModel, id: string): string {
  const holder = takenIds(records, model).get(id)
  if (holder === undefined) return `unknown id "${id}"`
  return `"${id}" is ${holder}. A draft changes as a page: groma view <draft-id> prints it, and groma draft stores it again`
}

/** The kebab id a new name gets, provided nothing else has it (see idConflict). */
export function freeId(records: ArchitectureRecords, model: ArchitectureModel, name: string): string {
  const id = kebabCase(name)
  if (id === '') throw new Error('name must contain a letter or a digit')
  const conflict = idConflict(records, model, id)
  if (conflict !== undefined) throw new Error(conflict)
  return id
}
