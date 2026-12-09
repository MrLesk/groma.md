import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { withGitRevision } from '../../history/revisions.ts'
import type { ArchitectureGraph } from '../../types.ts'

export interface SourcePayload {
  source: string
}

/** Reads a selected component's Code file, or a peer-owned file opened from that component. */
export async function readSource(
  repositoryRoot: string,
  world: ArchitectureGraph,
  revision: string | null,
  elementId: string,
  file: string,
  options: { isolateGitEnv?: boolean; subPathPrefix?: string } = {},
): Promise<SourcePayload | undefined> {
  const element = world.elements.find(candidate => (
    candidate.kind === 'component'
    && candidate.representationId === elementId
  ))
  if (element === undefined) return undefined
  const reference = element.code.find(candidate => candidate.file === file)
    ?? world.elements.flatMap(candidate => candidate.code).find(candidate => candidate.file === file)
  if (reference === undefined) return undefined

  const relativeFile = options.subPathPrefix === undefined
    ? reference.file
    : `${options.subPathPrefix}/${reference.file}`
  const load = async (root: string): Promise<SourcePayload> => {
    const source = await readFile(path.join(root, relativeFile), 'utf8')
    return { source }
  }
  return revision === null
    ? load(repositoryRoot)
    : withGitRevision(repositoryRoot, revision, load, options.isolateGitEnv === true)
}
