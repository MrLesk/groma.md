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
import type { RelationshipOwner } from './types.ts'

export type { AddInput }

/** A combined map can show identical endpoint pairs stored in different projects. */
interface StoredLinkSelection {
  storedIn?: RelationshipOwner
}

export type EditArchitectureInput = EditInput & StoredLinkSelection
export type RemoveInput = Removal & StoredLinkSelection

async function superprojectAuthoring(repositoryRoot: string) {
  const tree = await superprojectTreeIfConfigured(repositoryRoot)
  if (tree === undefined) return undefined
  return { tree, ...await loadSuperprojectAuthoringContext(tree) }
}

async function setSystemMapping(root: string, input: { externalId: string; targetId: string | null }): Promise<void> {
  const context = await superprojectAuthoring(root)
  if (!context) throw new Error('system mappings belong to a superproject')
  await context.setMapping(input.externalId, input.targetId)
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

async function changeRelation(root: string, action: 'edit' | 'remove', input: RelationInput, storedIn?: RelationshipOwner) {
  const tree = await superprojectTreeIfConfigured(root)
  if (tree && (!storedIn || 'superproject' in storedIn)) {
    const context = await loadSuperprojectAuthoringContext(tree)
    const storing = await context.superprojectStoringRow(input, storedIn?.superproject)
    const checks = await context.flowChecksFor({ superproject: storing.key })
    return writeSuperprojectRelation(tree, storing, action, input, checks)
  }

  const key = storedIn && 'project' in storedIn ? storedIn.project : 'root'
  const owner = key === 'root' ? root : tree && findRecordProject(tree, key)?.root
  if (owner === undefined) throw new Error(`Unknown relationship project: ${key}`)
  return GromaFileSystem.open(owner).withAccess(async () => {
    const context = tree === undefined ? undefined : await loadSuperprojectAuthoringContext(tree)
    const checks = await context?.flowChecksFor({ project: key }) ?? []
    return action === 'edit' ? editRelation(owner, input, checks) : removeRelation(owner, input, checks)
  })
}

async function editInRepository(repositoryRoot: string, input: EditArchitectureInput): Promise<string | StructuralResult> {
  if (input.relation !== undefined) {
    return changeRelation(repositoryRoot, 'edit', relationEdit(input, input.relation), input.storedIn)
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
    return changeRelation(repositoryRoot, 'remove', { source: input.id, target: input.relation }, input.storedIn)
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
  setSystemMapping: protectedWrite(setSystemMapping),
  draft: protectedWrite(storeDraft),
  storeDrawing: protectedWrite(storeDrawing),
  approve: protectedWrite(approveDraft),
  accept: protectedWrite(acceptPart),
  add: protectedWrite(addInRepository as typeof addThing),
  edit: protectedWrite(editInRepository),
  remove: protectedWrite(removeInRepository),
}
