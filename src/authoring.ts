import { addThing } from './add.ts'
import type { AddInput } from './add.ts'
import { acceptGhost } from './accept.ts'
import { acceptRelation, addRelation, editRelation, removeRelation, type RelationInput } from './relation.ts'
import type { StructuralResult } from './curate.ts'
import { draftElement } from './draft.ts'
import type { DraftElementInput } from './draft.ts'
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

export interface AcceptInput {
  id: string
  relation?: string
}

export interface DraftRelationInput {
  kind: 'relation'
  name: string
  relation: string
  description?: string
  technology?: string
}

export type DraftInput = DraftElementInput | DraftRelationInput
export type { AddInput, DraftElementInput }

/** A stored link uses local paths in its owning project, or qualified paths for a shared row.
 * Other commands omit the selector and infer the destination from the endpoints. */
interface StoredLinkSelection {
  relationProject?: string | null
}

export type EditArchitectureInput = EditInput & StoredLinkSelection
export type RemoveInput = Removal & StoredLinkSelection

async function superprojectAuthoring(repositoryRoot: string) {
  const tree = await superprojectTreeIfConfigured(repositoryRoot)
  if (tree === undefined) return undefined
  return { tree, ...await loadSuperprojectAuthoringContext(tree) }
}

async function draftThing(repositoryRoot: string, input: DraftInput): Promise<string> {
  if ('relation' in input) {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx !== undefined) {
      return writeSuperprojectRelation(superCtx.tree, superCtx.openedRoot, 'draft', {
        source: input.name, target: input.relation, description: input.description, technology: input.technology,
      }, superCtx.model.flows)
    }
    return addRelation(repositoryRoot, {
      source: input.name, target: input.relation,
      description: input.description, technology: input.technology,
    }, 'draft')
  }
  return draftElement(repositoryRoot, input)
}

async function addInRepository(repositoryRoot: string, input: AddInput): Promise<string | StructuralResult> {
  if (input.thing === 'relation' || input.thing === 'flow') {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx !== undefined) {
      if (input.thing === 'relation') {
        return writeSuperprojectRelation(superCtx.tree, superCtx.openedRoot, 'add', {
          source: input.name, target: input.relation ?? '', description: input.description, technology: input.technology,
        }, superCtx.model.flows)
      }
      return addSuperprojectFlow(superCtx.tree, superCtx.openedRoot.ownMap, superCtx.model.relationships, input.name, {
        overview: input.overview, steps: input.steps, description: input.description,
      })
    }
  }
  return addThing(repositoryRoot, input)
}

async function changeRelation(
  root: string,
  action: 'edit' | 'remove',
  input: RelationInput,
  projectKey?: string | null,
) {
  const tree = await superprojectTreeIfConfigured(root)
  if (tree && projectKey == null) {
    const { superprojectStoringRow, flowsDependingOn } = await loadSuperprojectAuthoringContext(tree)
    const storing = await superprojectStoringRow(input)
    return writeSuperprojectRelation(tree, storing, action, input, flowsDependingOn({ superproject: storing.key }))
  }

  let owner = root
  if (typeof projectKey === 'string' && projectKey !== 'root') {
    const project = tree === undefined ? undefined : findRecordProject(tree, projectKey)
    if (!project) throw new Error(`Unknown relationship project: ${projectKey}`)
    owner = project.root
  }
  return GromaFileSystem.open(owner).withAccess(async () => {
    const context = tree === undefined ? undefined : await loadSuperprojectAuthoringContext(tree)
    const parentFlows = context?.flowsDependingOn({ project: projectKey ?? 'root' }) ?? []
    return action === 'edit' ? editRelation(owner, input, parentFlows) : removeRelation(owner, input, parentFlows)
  })
}

async function editInRepository(repositoryRoot: string, input: EditArchitectureInput): Promise<string | StructuralResult> {
  if (input.relation !== undefined) {
    return changeRelation(repositoryRoot, 'edit', relationEdit(input, input.relation), input.relationProject)
  }
  if (input.alsoIds === undefined && hasSuperprojectFlow(repositoryRoot, input.id)) {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx) {
      assertValidFlowEdit(input)
      return editSuperprojectFlow(superCtx.tree, superCtx.openedRoot.ownMap, superCtx.model.relationships, input.id, input)
    }
  }
  return editArchitecture(repositoryRoot, input)
}

async function removeInRepository(repositoryRoot: string, input: RemoveInput): Promise<string | StructuralResult> {
  if (input.relation !== undefined) {
    return changeRelation(repositoryRoot, 'remove', { source: input.id, target: input.relation }, input.relationProject)
  }
  if (hasSuperprojectFlow(repositoryRoot, input.id)) {
    const tree = await superprojectTreeIfConfigured(repositoryRoot)
    if (tree) return removeSuperprojectFlow(tree, input.id)
  }
  return removeThing(repositoryRoot, input)
}

async function acceptThing(repositoryRoot: string, input: AcceptInput): Promise<string> {
  if (input.relation !== undefined) {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx !== undefined) {
      const row = { source: input.id, target: input.relation }
      const storing = await superCtx.superprojectStoringRow(row)
      return writeSuperprojectRelation(superCtx.tree, storing, 'accept', row, superCtx.model.flows)
    }
    return acceptRelation(repositoryRoot, { source: input.id, target: input.relation })
  }
  const result = await acceptGhost(repositoryRoot, input.id)
  if (result === 'not-draft') throw new Error('not a draft')
  if (result === 'unmatched') throw new Error('no scan match')
  return input.id
}

/** Keep each verb's overloads while wrapping every call in the same storage boundary. */
function protectedWrite<Write extends (root: string, input: never) => Promise<unknown>>(write: Write): Write {
  return ((root: string, input: never) =>
    GromaFileSystem.open(root).withAccess(() => write(root, input))) as Write
}

/** The writes the web shares with the CLI. Storage protects the complete operation, including its first read. */
export const writes = {
  draft: protectedWrite(draftThing),
  add: protectedWrite(addInRepository as typeof addThing),
  edit: protectedWrite(editInRepository),
  remove: protectedWrite(removeInRepository),
  accept: protectedWrite(acceptThing),
}
