import path from 'node:path'

import { renderFrontmatter } from 'comark/render'

import { inlineLinkTarget, leadingSectionSource } from './architecture-markdown.ts'
import { ArchitectureModelError } from './architecture-model.ts'
import { checkEdit, type EditValues } from './authoring-conflict.ts'
import { elementLink, withElementLinks } from './element-links.ts'
import { stepsSection } from './flow-authoring.ts'
import { resolveFlows, type FlowResolutionModel } from './flow-model.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { parsedDocument, replaceLeadProse, type TagChanges, withDescription, withTags, withTitle } from './markdown-emitter.ts'
import { kebabCase, requireText } from './naming.ts'
import { FLOW_TYPE, requireConceptType } from './okf-profile.ts'
import type { ProjectTree } from './project-discovery.ts'
import { aliasedSuperElements, readParsedSuperFile, type SuperprojectLinkIndex } from './supergraph-links.ts'
import type {
  AnnotatedRelationship,
  ArchitectureDocument,
  ArchitectureFlow,
  FilesystemAccessHandler,
  UnresolvedFlowStep,
} from './types.ts'

const STEPS_HEADING = '## Steps'

export function hasSuperprojectFlow(repositoryRoot: string, id: string): boolean {
  return GromaFileSystem.find(repositoryRoot)?.exists(`flows/${id}.md`) === true
}

function buildFlowResolutionModel(
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
): FlowResolutionModel {
  return {
    elements: aliasedSuperElements(index),
    relationships: relationships.map(rel => ({ sourceId: rel.source, targetId: rel.target })),
  }
}

function requireFlowConcept(document: ArchitectureDocument): ArchitectureDocument {
  if (requireConceptType(document.frontmatter, document.sourceFilename) !== FLOW_TYPE) {
    throw new ArchitectureModelError('INVALID_FLOW', document.sourceFilename, `flow must have type "${FLOW_TYPE}"`)
  }
  return document
}

export async function loadSuperprojectFlows(
  treeRoot: string,
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
  onFilesystemAccess?: FilesystemAccessHandler,
  options?: { skipBroken?: boolean; unresolved?: UnresolvedFlowStep[] },
): Promise<ArchitectureFlow[]> {
  const filesystem = GromaFileSystem.find(treeRoot)
  if (filesystem === undefined || !filesystem.exists('flows')) return []
  onFilesystemAccess?.({ operation: 'read-directory', filename: filesystem.absolute('flows') })
  const entries = (await filesystem.list('flows'))
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => path.posix.join('flows', entry.name))
    .sort()
  if (entries.length === 0) return []
  const rawDocs = await Promise.all(entries.map(rel => readParsedSuperFile(filesystem, rel, onFilesystemAccess)))
  const documents = rawDocs.map(requireFlowConcept)
  const flowModel = buildFlowResolutionModel(index, relationships)
  if (!options?.skipBroken) return resolveFlows(documents, flowModel, options?.unresolved)
  return documents.flatMap(doc => {
    try { return resolveFlows([doc], flowModel) } catch { return [] }
  })
}

function expandStepElementIds(source: string, flowFilename: string, index: SuperprojectLinkIndex): string {
  const inlinePattern = new RegExp(String.raw`\[(?:\\.|[^[\]\\])*\]${inlineLinkTarget}`, 'g')
  return source.replace(inlinePattern, (full, target: string) => {
    const byId = index.byId.get(target.trim())
    return byId === undefined ? full : elementLink(flowFilename, byId)
  })
}

async function allocateSuperFlowId(filesystem: GromaFileSystem, index: SuperprojectLinkIndex, title: string): Promise<string> {
  const base = kebabCase(title) || 'flow'
  const taken = new Set(index.elements.map(el => el.id))
  if (filesystem.exists('flows')) {
    for (const entry of await filesystem.list('flows')) {
      if (entry.isFile() && entry.name.endsWith('.md')) taken.add(entry.name.slice(0, -3))
    }
  }
  if (!taken.has(base)) return base
  let suffix = 2
  while (taken.has(`${base}-${suffix}`)) suffix++
  return `${base}-${suffix}`
}

async function validateAndSaveSuperFlow(
  filesystem: GromaFileSystem,
  filename: string,
  source: string,
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
): Promise<void> {
  const doc = requireFlowConcept(await parsedDocument(filename, source))
  const existing = filesystem.exists('flows')
    ? await Promise.all((await filesystem.list('flows'))
      .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
      .map(entry => path.posix.join('flows', entry.name))
      .filter(rel => filesystem.sourceFilename(rel) !== filename)
      .map(rel => readParsedSuperFile(filesystem, rel)))
    : []
  resolveFlows([...existing.map(requireFlowConcept), doc], buildFlowResolutionModel(index, relationships))
  await filesystem.writeSource(filename, source)
}

function requireExistingSuperFlow(treeRoot: string, flowId: string): {
  filesystem: GromaFileSystem
  relPath: string
  filename: string
} {
  const filesystem = GromaFileSystem.open(treeRoot)
  const relPath = `flows/${flowId}.md`
  if (!filesystem.exists(relPath)) throw new Error(`unknown id "${flowId}"`)
  return { filesystem, relPath, filename: filesystem.sourceFilename(relPath) }
}

export async function addSuperprojectFlow(
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
  title: string,
  input: { overview?: string; steps?: string; description?: string },
): Promise<string> {
  const filesystem = GromaFileSystem.open(tree.root)
  const id = await allocateSuperFlowId(filesystem, index, title)
  const filename = filesystem.sourceFilename(`flows/${id}.md`)
  const rawSteps = expandStepElementIds(requireText(input.steps, '--steps'), filename, index)
  const frontmatter = renderFrontmatter({
    type: FLOW_TYPE,
    title,
    ...(input.description === undefined ? {} : { description: input.description }),
    groma: { id },
  })
  const rawDoc = `---\n${frontmatter}\n---\n\n${requireText(input.overview, '--overview')}\n\n${STEPS_HEADING}\n\n${rawSteps}\n`
  const linked = withElementLinks(rawDoc, filename, stepsSection, index.elements)
  await validateAndSaveSuperFlow(filesystem, filename, linked, index, relationships)
  return id
}

export async function editSuperprojectFlow(
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
  flowId: string,
  input: TagChanges & { title?: string; overview?: string; description?: string; steps?: string; original?: EditValues },
): Promise<string> {
  const { filesystem, relPath, filename } = requireExistingSuperFlow(tree.root, flowId)
  let source = await filesystem.read(relPath)
  const currentDoc = requireFlowConcept(await parsedDocument(filename, source))
  checkEdit(input.original, {
    title: String(currentDoc.frontmatter.title ?? ''),
    description: typeof currentDoc.frontmatter.description === 'string' ? currentDoc.frontmatter.description : undefined,
    overview: leadingSectionSource(currentDoc.body),
  }, input)

  if (input.title !== undefined) source = withTitle(source, requireText(input.title, '--title'))
  if (input.overview !== undefined) source = replaceLeadProse(source, requireText(input.overview, '--overview'))
  source = withDescription(source, input.description)
  source = withTags(source, input)
  if (input.steps !== undefined) {
    const expanded = expandStepElementIds(requireText(input.steps, '--steps'), filename, index)
    source = source.replace(new RegExp(`\\n${STEPS_HEADING}\\s*\\n[\\s\\S]*$`), `\n${STEPS_HEADING}\n\n${expanded}\n`)
    source = withElementLinks(source, filename, stepsSection, index.elements)
  }
  await validateAndSaveSuperFlow(filesystem, filename, source, index, relationships)
  return flowId
}

export async function removeSuperprojectFlow(tree: ProjectTree, flowId: string): Promise<string> {
  const { filesystem, filename } = requireExistingSuperFlow(tree.root, flowId)
  await filesystem.removeSource(filename)
  return flowId
}
