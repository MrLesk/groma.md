import type { SavedAsset } from '../../../assets.ts'
import type { ArchitectureGraph, C4Kind, WorkItem } from '../../../types.ts'
import { kindLabel } from '../../atoms/kind.ts'

export type MarkdownEditorMode = 'write' | 'split' | 'preview'

export type MarkdownTargetKind = C4Kind | 'group' | 'flow' | 'task'

export interface MarkdownRecordTarget {
  id: string
  representationId: string
  kind: MarkdownTargetKind
  title: string
  subtitle: string
  href: string
}

export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const EDITOR_MODE_STORAGE_KEY = 'groma.markdownEditorMode'

export function isEditorMode(value: string | null | undefined): value is MarkdownEditorMode {
  return value === 'write' || value === 'split' || value === 'preview'
}

export function readSavedEditorMode(storage?: KeyValueStorage | null): MarkdownEditorMode {
  try {
    const raw = storage?.getItem(EDITOR_MODE_STORAGE_KEY)
    return isEditorMode(raw) ? raw : 'write'
  } catch {
    return 'write'
  }
}

export function saveEditorMode(mode: MarkdownEditorMode, storage?: KeyValueStorage | null): void {
  try {
    storage?.setItem(EDITOR_MODE_STORAGE_KEY, mode)
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
}

export function recordHref(kind: MarkdownTargetKind, id: string): string {
  return `?${kind}=${encodeURIComponent(id)}`
}

export function buildMarkdownRecords(
  world: ArchitectureGraph,
  tasks: readonly WorkItem[] = [],
): MarkdownRecordTarget[] {
  const records: MarkdownRecordTarget[] = []
  for (const element of world.elements) {
    records.push({
      id: element.id,
      representationId: element.representationId,
      kind: element.kind,
      title: element.title,
      subtitle: kindLabel(element.kind, element.external),
      href: recordHref(element.kind, element.id),
    })
  }
  for (const group of world.groups) {
    records.push({
      id: group.id,
      representationId: group.id,
      kind: 'group',
      title: group.title,
      subtitle: 'Group',
      href: recordHref('group', group.id),
    })
  }
  for (const flow of world.flows) {
    records.push({
      id: flow.id,
      representationId: flow.id,
      kind: 'flow',
      title: flow.title,
      subtitle: 'Flow',
      href: recordHref('flow', flow.id),
    })
  }
  for (const task of tasks) {
    records.push({
      id: task.id,
      representationId: task.id,
      kind: 'task',
      title: task.title,
      subtitle: `Task · ${task.status}`,
      href: recordHref('task', task.id),
    })
  }
  return records
}

export function lookupRecordMap(records: readonly MarkdownRecordTarget[]): Map<string, MarkdownRecordTarget> {
  const map = new Map<string, MarkdownRecordTarget>()
  for (const record of records) {
    map.set(record.id, record)
    if (record.kind === 'task') map.set(record.id.toUpperCase(), record)
  }
  return map
}

export function resolveRecordToken(
  rawToken: string,
  lookup: ReadonlyMap<string, MarkdownRecordTarget>,
): MarkdownRecordTarget | undefined {
  const token = rawToken.startsWith('@') ? rawToken.slice(1) : rawToken
  const direct = lookup.get(token)
  if (direct !== undefined) return direct
  const upper = lookup.get(token.toUpperCase())
  return upper?.kind === 'task' ? upper : undefined
}

export interface MarkdownEnvironment {
  records(): readonly MarkdownRecordTarget[]
  lookup(): ReadonlyMap<string, MarkdownRecordTarget>
  uploadAsset?: (file: File) => Promise<SavedAsset>
  openRecord?: (target: MarkdownRecordTarget) => void
}

let activeEnvironment: MarkdownEnvironment = {
  records: () => [],
  lookup: () => new Map(),
}

export function configureMarkdownEnvironment(next: MarkdownEnvironment): void {
  activeEnvironment = next
}

export function markdownEnvironment(): MarkdownEnvironment {
  return activeEnvironment
}
