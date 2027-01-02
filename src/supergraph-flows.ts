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

/** What the drafts of a combined map only plan, addressed as the links of one superproject address what exists. Only flows of groma 1.0.0 lead there. */
export interface PlannedForFlows {
  elements: SuperprojectLinkIndex['hiddenElements']
  connections: { source: string; target: string }[]
}

/** `hidden` are elements that a step can lead to and this map does not show; a flow with such a step is left out. */
function buildFlowResolutionModel(
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
  hidden: SuperprojectLinkIndex['hiddenElements'] = [],
): FlowResolutionModel {
  const hiddenIds = new Set(hidden.map(element => element.id))
  return {
    elements: [...aliasedSuperElements(index), ...hidden],
    relationships: relationships.map(rel => ({ sourceId: rel.source, targetId: rel.target })),
    connection(source, target) {
      if (hiddenIds.has(source) || hiddenIds.has(target)) return
      return index.visibility.connection(source, target)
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
  options: { planned?: PlannedForFlows; skipBroken?: boolean; review?: boolean },
): Promise<{ flows: ArchitectureFlow[]; unresolved: UnresolvedFlowStep[] }> {
  return readingSuperproject(superproject.key, async () => {
    // The opened root's flows are authored on this map. A nested superproject's own map still shows a flow
    // that steps onto an element hidden here, so this map leaves that flow out. A flow of groma 1.0.0 can also
    // lead over something that is only planned; it waits until that is built.
    const planned = options.planned ?? { elements: [], connections: [] }
    const hidden = superproject.key === 'root' ? [] : superproject.linkIndex.hiddenElements
    const flowModel: FlowResolutionModel = {
      ...buildFlowResolutionModel(superproject.linkIndex, relationships, [...hidden, ...planned.elements]), planned: planned.connections,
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
