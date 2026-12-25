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
import { upgradeGroupFields } from './group-upgrade.ts'

import type {
  ArchitectureDocument,
  ArchitectureRecords,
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
      if (entryPath === 'assets') continue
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

async function parseDocument(
  filesystem: GromaFileSystem,
  relativeFilename: string,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureDocument> {
  const sourceFilename = filesystem.sourceFilename(relativeFilename)
  let source: string

  try {
    recordFilesystemAccess(
      onFilesystemAccess,
      'read-file',
      filesystem.absolute(relativeFilename),
    )
    source = await filesystem.read(relativeFilename)
  } catch (error) {
    throw new ArchitectureReadError(sourceFilename, 'read', error)
  }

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
  options: { onFilesystemAccess?: FilesystemAccessHandler } = {},
): Promise<ArchitectureRecords> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  return filesystem.withRead(async underWriteLock => {
    const records = await readArchitecture(filesystem, options.onFilesystemAccess)
    return deepFreeze(await upgradeGroupFields(repositoryRoot, records, underWriteLock))
  })
}

async function readArchitecture(
  filesystem: GromaFileSystem,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureRecords> {
  await requireGromaPackage(filesystem, onFilesystemAccess)
  const filenames = await listMarkdownFiles(filesystem, '', onFilesystemAccess)
  return readRecords(filenames, filename => parseDocument(filesystem, filename, onFilesystemAccess))
}

/** Working trees and Git revisions classify the same bundle-relative Markdown paths. */
export async function readRecords(
  filenames: readonly string[],
  read: (filename: string) => Promise<ArchitectureDocument>,
): Promise<ArchitectureRecords> {
  const documents: ArchitectureDocument[] = []
  const drafts: ArchitectureDocument[] = []
  const flows: ArchitectureDocument[] = []
  const groups: ArchitectureDocument[] = []

  const records = filenames.filter(filename => !rootDocuments.has(filename) && !isReservedDocument(filename))
  const parsed = await Promise.all(records.map(async filename => [filename, await read(filename)] as const))
  for (const [filename, document] of parsed) {
    if (!isConcept(document.frontmatter)) continue
    if (filename.startsWith('drafts/')) {
      drafts.push(document)
      continue
    }
    const type = requireConceptType(document.frontmatter, document.sourceFilename)
    if (type === FLOW_TYPE) flows.push(document)
    if (type === GROUP_TYPE) groups.push(document)
    if (c4Kind(type) !== undefined) documents.push(document)
  }

  return { documents, drafts, flows, groups }
}
