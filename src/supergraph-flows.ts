import path from 'node:path'

import { renderFrontmatter } from 'comark/render'

import { leadingSectionSource } from './architecture-markdown.ts'
import { ArchitectureModelError } from './architecture-model.ts'
import { checkEdit, type EditValues } from './authoring-conflict.ts'
import { withElementLinksAcceptingIds } from './element-links.ts'
import { stepsSection } from './flow-authoring.ts'
import { resolveFlows, type FlowResolutionModel } from './flow-model.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { parsedDocument, replaceLeadProse, type TagChanges, withDescription, withTags, withTitle } from './markdown-emitter.ts'
import { kebabCase, requireText } from './naming.ts'
import { FLOW_TYPE, isConcept, requireConceptType } from './okf-profile.ts'
import type { ProjectTree } from './project-discovery.ts'
import { sliceQualifiedFile, sliceQualifiedId } from './supergraph-id.ts'
import {
  aliasedSuperElements,
  readingSuperproject,
  readParsedSuperFile,
  type LoadedSuperproject,
  type SuperprojectLinkIndex,
} from './supergraph-links.ts'
import type { SystemMappings } from './system-mappings.ts'
import type {
  AnnotatedRelationship,
  ArchitectureDocument,
  ArchitectureElement,
  ArchitectureFlow,
  FilesystemAccessHandler,
  UnresolvedFlowStep,
} from './types.ts'

const STEPS_HEADING = '## Steps'

export function hasSuperprojectFlow(repositoryRoot: string, id: string): boolean {
  return GromaFileSystem.find(repositoryRoot)?.exists(`flows/${id}.md`) === true
}

/** What the drafts of a combined map only plan, addressed as the links of one superproject address what exists. Only flows of groma 1.0.0 lead there. */
export interface PlannedForFlows {
  elements: Pick<ArchitectureElement, 'id' | 'sourceFilename'>[]
  connections: { source: string; target: string }[]
}

/** Resolve each stored step before applying the map's system mappings. Planned endpoints have no live step yet. */
function buildFlowResolutionModel(
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
  planned: PlannedForFlows['elements'] = [],
  mappings = index.mappings,
): FlowResolutionModel {
  const plannedIds = new Set(planned.map(element => element.id))
  return {
    elements: [...aliasedSuperElements(index), ...planned],
    relationships: relationships.map(rel => ({ sourceId: rel.source, targetId: rel.target })),
    connection(source, target) {
      if (plannedIds.has(source) || plannedIds.has(target)) return
      return mappings.connection(source, target)
    },
  }
}

function requireFlowConcept(document: ArchitectureDocument): ArchitectureDocument {
  if (requireConceptType(document.frontmatter, document.sourceFilename) !== FLOW_TYPE) {
    throw new ArchitectureModelError('INVALID_FLOW', document.sourceFilename, `flow must have type "${FLOW_TYPE}"`)
  }
  return document
}

/**
 * Names a flow on the combined map after the project whose `flows/` folder stores it, at any depth:
 * `<key>::<id>`, stored in `<key>/<file>`. The opened root (key `root`) keeps the flow's own names.
 */
export function qualifyFlow(projectKey: string, flow: ArchitectureFlow): ArchitectureFlow {
  return { ...flow, id: sliceQualifiedId(projectKey, flow.id), sourceFilename: sliceQualifiedFile(projectKey, flow.sourceFilename) }
}

export async function readSuperprojectFlowDocuments(
  filesystem: GromaFileSystem,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureDocument[]> {
  if (!filesystem.exists('flows')) return []
  onFilesystemAccess?.({ operation: 'read-directory', filename: filesystem.absolute('flows') })
  const entries = (await filesystem.list('flows'))
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => path.posix.join('flows', entry.name))
    .sort()
  const rawDocs = await Promise.all(entries.map(rel => readParsedSuperFile(filesystem, rel, onFilesystemAccess)))
  return rawDocs.filter(document => isConcept(document.frontmatter)).map(requireFlowConcept)
}

/**
 * The flows one superproject stores, resolved against the combined map's relationships. Step links resolve
 * relative to the superproject's own folder through its link index, so a nested superproject reads like the opened
 * root. The flows, and the unresolved steps that review collects, are named by the superproject's key.
 */
export function loadSuperprojectFlows(
  superproject: LoadedSuperproject,
  documents: readonly ArchitectureDocument[],
  relationships: readonly AnnotatedRelationship[],
  options: {
    mappings?: SystemMappings
    onOwnMap?: readonly { source: string; target: string }[]
    planned?: PlannedForFlows
    skipBroken?: boolean
    review?: boolean
  },
): Promise<{ flows: ArchitectureFlow[]; unresolved: UnresolvedFlowStep[] }> {
  return readingSuperproject(superproject.key, async () => {
    const planned = options.planned ?? { elements: [], connections: [] }
    const mappings = options.mappings ?? superproject.linkIndex.mappings
    const shared = options.onOwnMap ?? []
    const flowModel: FlowResolutionModel = {
      ...buildFlowResolutionModel(superproject.linkIndex, relationships, planned.elements, mappings),
      offMap: [...planned.connections, ...shared.flatMap(({ source, target }) => mappings.connection(source, target) ?? [])],
    }
    const unresolved: UnresolvedFlowStep[] = []
    const flows = options.skipBroken
      ? documents.flatMap(doc => {
        try { return resolveFlows([doc], flowModel) } catch { return [] }
      })
      : resolveFlows(documents, flowModel, options.review ? unresolved : undefined)
    return {
      flows: flows.map(flow => qualifyFlow(superproject.key, flow)),
      unresolved: unresolved.map(step => ({ ...step, flow: sliceQualifiedId(superproject.key, step.flow) })),
    }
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
  const others = (await readSuperprojectFlowDocuments(filesystem)).filter(other => other.sourceFilename !== filename)
  resolveFlows([...others, doc], buildFlowResolutionModel(index, relationships))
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
  const rawSteps = requireText(input.steps, '--steps')
  const frontmatter = renderFrontmatter({
    type: FLOW_TYPE,
    title,
    ...(input.description === undefined ? {} : { description: input.description }),
    groma: { id },
  })
  const rawDoc = `---\n${frontmatter}\n---\n\n${requireText(input.overview, '--overview')}\n\n${STEPS_HEADING}\n\n${rawSteps}\n`
  const linked = withElementLinksAcceptingIds(rawDoc, filename, stepsSection, index.elements)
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
    const steps = requireText(input.steps, '--steps')
    source = source.replace(new RegExp(`\\n${STEPS_HEADING}\\s*\\n[\\s\\S]*$`), `\n${STEPS_HEADING}\n\n${steps}\n`)
    source = withElementLinksAcceptingIds(source, filename, stepsSection, index.elements)
  }
  await validateAndSaveSuperFlow(filesystem, filename, source, index, relationships)
  return flowId
}

export async function removeSuperprojectFlow(tree: ProjectTree, flowId: string): Promise<string> {
  const { filesystem, filename } = requireExistingSuperFlow(tree.root, flowId)
  await filesystem.removeSource(filename)
  return flowId
}
