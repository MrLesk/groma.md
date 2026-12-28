import path from 'node:path'

import { parseFrontmatter } from 'comark/plugins/frontmatter'

import { parseArchitectureMarkdown } from './architecture-markdown.ts'

import {
  FLOW_TYPE,
  GROUP_TYPE,
  c4Kind,
  isConcept,
  requireConceptType,
  requireProjectMetadata,
  requireProjectOverview,
} from './okf-profile.ts'
import { isReservedDocument } from './architecture-path.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { upgradeDraftFiles } from './drafts/upgrade.ts'
import { upgradeGroupFields } from './group-upgrade.ts'

import type {
  ArchitectureDocument,
  ArchitectureRecords,
  DraftRecord,
  FilesystemAccessHandler,
} from './types.ts'

export class ArchitectureReadError extends Error {
  readonly sourceFilename: string
  readonly stage: 'read' | 'parse' | 'serialize'

  constructor(
    sourceFilename: string,
    stage: 'read' | 'parse' | 'serialize',
    cause: unknown,
  ) {
    const detail = cause instanceof Error ? cause.message : String(cause)
    const message = stage === 'parse'
      ? `Comark could not parse ${sourceFilename}: ${detail}`
      : stage === 'read'
        ? `Could not read architecture Markdown ${sourceFilename}: ${detail}`
        : `Could not serialize Comark data for ${sourceFilename}: ${detail}`

    super(message, { cause })
    this.name = 'ArchitectureReadError'
    this.sourceFilename = sourceFilename
    this.stage = stage
  }
}

function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) {
    return value
  }

  Object.freeze(value)
  for (const child of Object.values(value as Record<string, unknown>)) {
    deepFreeze(child)
  }

  return value
}

function recordFilesystemAccess(
  onFilesystemAccess: FilesystemAccessHandler | undefined,
  operation: 'read-directory' | 'read-file',
  filename: string,
) {
  onFilesystemAccess?.({ operation, filename })
}

async function listMarkdownFiles(
  filesystem: GromaFileSystem,
  directory: string,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<string[]> {
  recordFilesystemAccess(
    onFilesystemAccess,
    'read-directory',
    filesystem.absolute(directory),
  )
  const entries = await filesystem.list(directory)
  const files: string[] = []

  for (const entry of entries) {
    const entryPath = path.posix.join(directory, entry.name)

    if (entry.isDirectory()) {
      // Assets are no records, and readDraftRecords reads the drafts.
      if (entryPath === 'assets' || entryPath === 'drafts') continue
      files.push(...await listMarkdownFiles(
        filesystem,
        entryPath,
        onFilesystemAccess,
      ))
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push(entryPath)
    }
  }

  return files.sort()
}

/** The root documents describe the bundle, project, and superproject relationships, never an element. */
const rootDocuments = new Set(['index.md', 'project.md', 'relationships.md'])

async function readMarkdown(
  filesystem: GromaFileSystem,
  relativeFilename: string,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<string> {
  try {
    recordFilesystemAccess(
      onFilesystemAccess,
      'read-file',
      filesystem.absolute(relativeFilename),
    )
    return await filesystem.read(relativeFilename)
  } catch (error) {
    throw new ArchitectureReadError(filesystem.sourceFilename(relativeFilename), 'read', error)
  }
}

/** Other Markdown beside the pages, such as a README, is no draft. A page whose frontmatter cannot be read is one, and says so. */
function isDraftPage({ markdown }: DraftRecord): boolean {
  try { return isConcept(parseFrontmatter(markdown).data) } catch { return true }
}

/** The draft pages as text. src/drafts/page.ts takes them apart, so a mistake in one never stops the other records. */
export async function readDraftRecords(
  filesystem: GromaFileSystem,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<DraftRecord[]> {
  if (!filesystem.exists('drafts')) return []
  const filenames = await listMarkdownFiles(filesystem, 'drafts', onFilesystemAccess)
  const records = await Promise.all(filenames.filter(filename => !isReservedDocument(filename)).map(async filename => ({
    sourceFilename: filesystem.sourceFilename(filename),
    markdown: await readMarkdown(filesystem, filename, onFilesystemAccess),
  })))
  return records.filter(isDraftPage)
}

async function parseDocument(
  filesystem: GromaFileSystem,
  relativeFilename: string,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureDocument> {
  const sourceFilename = filesystem.sourceFilename(relativeFilename)
  const source = await readMarkdown(filesystem, relativeFilename, onFilesystemAccess)
  return parseStoredDocument(sourceFilename, source)
}

async function parseStoredDocument(sourceFilename: string, source: string): Promise<ArchitectureDocument> {
  let tree: Awaited<ReturnType<typeof parseArchitectureMarkdown>>
  try {
    tree = await parseArchitectureMarkdown(source)
  } catch (error) {
    throw new ArchitectureReadError(sourceFilename, 'parse', error)
  }

  try {
    const { content } = parseFrontmatter(source)
    return deepFreeze(JSON.parse(JSON.stringify({
      sourceFilename,
      body: content,
      nodes: tree.nodes,
      frontmatter: tree.frontmatter,
    })) as ArchitectureDocument)
  } catch (error) {
    throw new ArchitectureReadError(sourceFilename, 'serialize', error)
  }
}

async function requireGromaPackage(
  filesystem: GromaFileSystem,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<void> {
  // The index must be readable, but no version or other metadata in it stops a bundle from loading.
  await parseDocument(filesystem, 'index.md', onFilesystemAccess)
  const project = await parseDocument(filesystem, 'project.md', onFilesystemAccess)
  requireProjectMetadata(project.frontmatter, project.sourceFilename)
  requireProjectOverview(project.nodes, project.body, project.sourceFilename)
}

/** Read the complete architecture tree from one consistent version of the project. */
export async function loadArchitecture(
  repositoryRoot: string,
  options: { onFilesystemAccess?: FilesystemAccessHandler; pendingUpgrades?: Array<() => Promise<void>> } = {},
): Promise<ArchitectureRecords> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  return filesystem.withRead(async underWriteLock => {
    const records = await readArchitecture(filesystem, options.onFilesystemAccess)
    const upgrade = async (persist: boolean) => {
      const withGroups = await upgradeGroupFields(repositoryRoot, records, persist)
      return upgradeDraftFiles(repositoryRoot, withGroups, persist)
    }
    // A draft write validates against the converted map before it changes any of the original files.
    const converted = await upgrade(underWriteLock && !options.pendingUpgrades)
    if (underWriteLock && converted !== records) {
      options.pendingUpgrades?.push(async () => { await upgrade(true) })
    }
    return deepFreeze(converted)
  })
}

async function readArchitecture(
  filesystem: GromaFileSystem,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureRecords> {
  await requireGromaPackage(filesystem, onFilesystemAccess)
  const filenames = (await listMarkdownFiles(filesystem, '', onFilesystemAccess)).filter(isRecord)
  const parsed = await Promise.all(filenames.map(filename => parseDocument(filesystem, filename, onFilesystemAccess)))
  return groupRecords(parsed, await readDraftRecords(filesystem, onFilesystemAccess))
}

function isRecord(filename: string): boolean {
  return !rootDocuments.has(filename) && !isReservedDocument(filename)
}

/** The same records from the Markdown saved in a commit, with draft pages kept as text. */
export async function savedRecords(markdown: ReadonlyMap<string, string>): Promise<ArchitectureRecords> {
  const documents: Promise<ArchitectureDocument>[] = []
  const drafts: DraftRecord[] = []
  for (const [sourceFilename, source] of markdown) {
    const filename = sourceFilename.slice(sourceFilename.indexOf('/') + 1)
    if (!isRecord(filename)) continue
    if (filename.startsWith('drafts/')) drafts.push({ sourceFilename, markdown: source })
    else documents.push(parseStoredDocument(sourceFilename, source))
  }
  return groupRecords(await Promise.all(documents), drafts.filter(isDraftPage))
}

function groupRecords(parsed: ArchitectureDocument[], drafts: DraftRecord[]): ArchitectureRecords {
  const documents: ArchitectureDocument[] = []
  const flows: ArchitectureDocument[] = []
  const groups: ArchitectureDocument[] = []
  for (const document of parsed) {
    if (!isConcept(document.frontmatter)) continue
    const type = requireConceptType(document.frontmatter, document.sourceFilename)
    if (type === FLOW_TYPE) flows.push(document)
    if (type === GROUP_TYPE) groups.push(document)
    if (c4Kind(type) !== undefined) documents.push(document)
  }

  return { documents, drafts, flows, groups }
}
