import { addThing } from './add.ts'
import type { AddInput } from './add.ts'
import { editRelation, removeRelation, type RelationInput } from './relation.ts'
import type { StructuralResult } from './curate.ts'
import { acceptPart } from './drafts/accept.ts'
import { approveDraft, hasDraftPage, removeDraft, storeDraft, storeDrawing } from './drafts/store.ts'
import { assertValidFlowEdit, editArchitecture, relationEdit } from './edit.ts'
import type { EditArchitectureInput as EditInput } from './edit.ts'
import { removeThing } from './remove.ts'
import type { RemoveInput as Removal } from './remove.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { findRecordProject } from './project-discovery.ts'
import { superprojectTreeIfConfigured } from './supergraph.ts'
import { loadSuperprojectAuthoringContext } from './supergraph-authoring.ts'
import {
  addSuperprojectFlow,
  editSuperprojectFlow,
  hasSuperprojectFlow,
  removeSuperprojectFlow,
} from './supergraph-flows.ts'
import { writeSuperprojectRelation } from './supergraph-links.ts'

export type { AddInput }

/** A stored link uses local paths in its owning project, or qualified paths for a shared row.
 * Other commands omit the selector and infer the destination from the endpoints. */
interface StoredLinkSelection {
  relationProject?: string | null
  /** The superproject whose relationships.md stores the row, as the combined map shows that row's owner. */
  relationSuperproject?: string
}

export type EditArchitectureInput = EditInput & StoredLinkSelection
export type RemoveInput = Removal & StoredLinkSelection

async function superprojectAuthoring(repositoryRoot: string) {
  const tree = await superprojectTreeIfConfigured(repositoryRoot)
  if (tree === undefined) return undefined
  return { tree, ...await loadSuperprojectAuthoringContext(tree) }
}

async function addInRepository(repositoryRoot: string, input: AddInput): Promise<string | StructuralResult> {
  if (input.thing === 'relation' || input.thing === 'flow') {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx !== undefined) {
      if (input.thing === 'relation') {
        return writeSuperprojectRelation(superCtx.tree, superCtx.openedRoot, 'add', {
          source: input.name, target: input.relation ?? '', description: input.description, technology: input.technology,
        })
      }
      return addSuperprojectFlow(superCtx.tree, superCtx.openedRoot.ownMap, superCtx.current.relationships, input.name, {
        overview: input.overview, steps: input.steps, description: input.description,
      })
    }
  }
  return addThing(repositoryRoot, input)
}

async function changeSuperprojectRelation(root: string, action: 'edit' | 'remove', input: RelationInput, key: string) {
  const tree = await superprojectTreeIfConfigured(root)
  const context = tree === undefined ? undefined : await loadSuperprojectAuthoringContext(tree)
  const storing = await context?.superprojectNamed(key)
  if (tree === undefined || context === undefined || storing === undefined) {
    throw new Error(`Unknown relationship superproject: ${key}`)
  }
  return writeSuperprojectRelation(tree, storing, action, input, await context.flowsDependingOn({ superproject: storing.key }))
}

async function changeRelation(root: string, action: 'edit' | 'remove', input: RelationInput, selection: StoredLinkSelection) {
  if (selection.relationSuperproject !== undefined) {
    return changeSuperprojectRelation(root, action, input, selection.relationSuperproject)
  }
  const tree = await superprojectTreeIfConfigured(root)
  const projectKey = selection.relationProject
  if (tree && projectKey == null) {
    const { superprojectStoringRow, flowsDependingOn } = await loadSuperprojectAuthoringContext(tree)
    const storing = await superprojectStoringRow(input)
    return writeSuperprojectRelation(tree, storing, action, input, await flowsDependingOn({ superproject: storing.key }))
  }

  let owner = root
  if (typeof projectKey === 'string' && projectKey !== 'root') {
    const project = tree === undefined ? undefined : findRecordProject(tree, projectKey)
    if (!project) throw new Error(`Unknown relationship project: ${projectKey}`)
    owner = project.root
  }
  return GromaFileSystem.open(owner).withAccess(async () => {
    const context = tree === undefined ? undefined : await loadSuperprojectAuthoringContext(tree)
    const key = projectKey ?? 'root'
    const parentChecks = { key, checks: await context?.flowsDependingOn({ project: key }) ?? [] }
    return action === 'edit' ? editRelation(owner, input, parentChecks) : removeRelation(owner, input, parentChecks)
  })
}

async function editInRepository(repositoryRoot: string, input: EditArchitectureInput): Promise<string | StructuralResult> {
  if (input.relation !== undefined) {
    return changeRelation(repositoryRoot, 'edit', relationEdit(input, input.relation), input)
  }
  if (input.alsoIds === undefined && hasSuperprojectFlow(repositoryRoot, input.id)) {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx) {
      assertValidFlowEdit(input)
      return editSuperprojectFlow(superCtx.tree, superCtx.openedRoot.ownMap, superCtx.current.relationships, input.id, input)
    }
  }
  return editArchitecture(repositoryRoot, input)
}

async function removeInRepository(repositoryRoot: string, input: RemoveInput): Promise<string | StructuralResult> {
  if (input.relation !== undefined) {
    return changeRelation(repositoryRoot, 'remove', { source: input.id, target: input.relation }, input)
  }
  if (hasSuperprojectFlow(repositoryRoot, input.id)) {
    const tree = await superprojectTreeIfConfigured(repositoryRoot)
    if (tree) return removeSuperprojectFlow(tree, input.id)
  }
  if (hasDraftPage(repositoryRoot, input.id)) return removeDraft(repositoryRoot, input.id)
  return removeThing(repositoryRoot, input)
}

/** Keep each verb's overloads while wrapping every call in the same storage boundary. */
function protectedWrite<Write extends (root: string, input: never) => Promise<unknown>>(write: Write): Write {
  return ((root: string, input: never) =>
    GromaFileSystem.open(root).withAccess(() => write(root, input))) as Write
}

/** The writes the web shares with the CLI. Storage protects the complete operation, including its first read. */
export const writes = {
  draft: protectedWrite(storeDraft),
  storeDrawing: protectedWrite(storeDrawing),
  approve: protectedWrite(approveDraft),
  accept: protectedWrite(acceptPart),
  add: protectedWrite(addInRepository as typeof addThing),
  edit: protectedWrite(editInRepository),
  remove: protectedWrite(removeInRepository),
}
