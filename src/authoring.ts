import { addThing } from './add.ts'
import type { AddInput } from './add.ts'
import { acceptGhost } from './accept.ts'
import { acceptRelation, addRelation } from './relation.ts'
import type { StructuralResult } from './curate.ts'
import { draftElement } from './draft.ts'
import type { DraftElementInput } from './draft.ts'
import { assertValidFlowEdit, assertValidRelationEdit, editArchitecture } from './edit.ts'
import type { EditArchitectureInput } from './edit.ts'
import { removeThing } from './remove.ts'
import type { RemoveInput } from './remove.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { loadSuperprojectAuthoringContext, superprojectTreeIfConfigured } from './supergraph.ts'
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
export type { AddInput, DraftElementInput, EditArchitectureInput, RemoveInput }

async function superprojectAuthoring(repositoryRoot: string) {
  const tree = await superprojectTreeIfConfigured(repositoryRoot)
  if (tree === undefined) return undefined
  const { linkIndex, model } = await loadSuperprojectAuthoringContext(tree)
  return { tree, linkIndex, model }
}

async function draftThing(repositoryRoot: string, input: DraftInput): Promise<string> {
  if ('relation' in input) {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx !== undefined) {
      return writeSuperprojectRelation(superCtx.tree, superCtx.linkIndex, 'draft', {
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
        return writeSuperprojectRelation(superCtx.tree, superCtx.linkIndex, 'add', {
          source: input.name, target: input.relation ?? '', description: input.description, technology: input.technology,
        }, superCtx.model.flows)
      }
      return addSuperprojectFlow(superCtx.tree, superCtx.linkIndex, superCtx.model.relationships, input.name, {
        overview: input.overview, steps: input.steps, description: input.description,
      })
    }
  }
  return addThing(repositoryRoot, input)
}

async function editInRepository(repositoryRoot: string, input: EditArchitectureInput): Promise<string | StructuralResult> {
  const maybeSuperFlow = input.alsoIds === undefined && hasSuperprojectFlow(repositoryRoot, input.id)
  if (input.relation !== undefined || maybeSuperFlow) {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx !== undefined) {
      if (input.relation !== undefined) {
        assertValidRelationEdit(input)
        return writeSuperprojectRelation(superCtx.tree, superCtx.linkIndex, 'edit', {
          source: input.id,
          target: input.relation,
          newSource: input.newSource,
          newTarget: input.newTarget,
          description: input.description,
          technology: input.technology,
          original: input.original,
        }, superCtx.model.flows)
      }
      assertValidFlowEdit(input)
      return editSuperprojectFlow(superCtx.tree, superCtx.linkIndex, superCtx.model.relationships, input.id, input)
    }
  }
  return editArchitecture(repositoryRoot, input)
}

async function removeInRepository(repositoryRoot: string, input: RemoveInput): Promise<string | StructuralResult> {
  const maybeSuperFlow = hasSuperprojectFlow(repositoryRoot, input.id)
  if (input.relation !== undefined || maybeSuperFlow) {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx !== undefined) {
      if (input.relation !== undefined) {
        return writeSuperprojectRelation(superCtx.tree, superCtx.linkIndex, 'remove', {
          source: input.id, target: input.relation,
        }, superCtx.model.flows)
      }
      return removeSuperprojectFlow(superCtx.tree, input.id)
    }
  }
  return removeThing(repositoryRoot, input)
}

async function acceptThing(repositoryRoot: string, input: AcceptInput): Promise<string> {
  if (input.relation !== undefined) {
    const superCtx = await superprojectAuthoring(repositoryRoot)
    if (superCtx !== undefined) {
      return writeSuperprojectRelation(superCtx.tree, superCtx.linkIndex, 'accept', {
        source: input.id, target: input.relation,
      }, superCtx.model.flows)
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
  edit: protectedWrite(editInRepository as typeof editArchitecture),
  remove: protectedWrite(removeInRepository as typeof removeThing),
  accept: protectedWrite(acceptThing),
}
