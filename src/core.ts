import { annotateArchitecture, attachCodeLines } from './annotate.ts'
import { architectureFindingsFor } from './architecture-findings.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { attachStandaloneLinkedProjects, loadSupergraphFromTree, superprojectTreeIfConfigured } from './supergraph.ts'
import type { AnnotatedArchitectureModel, FilesystemAccessHandler } from './types.ts'

export { acceptGhost, type AcceptResult } from './accept.ts'
export { annotateArchitecture }
export { reconcileScanObservations } from './scan-reconciler.ts'

export async function loadAnnotatedArchitecture(
  repositoryRoot: string,
  options: { onFilesystemAccess?: FilesystemAccessHandler; reviewLinks?: boolean } = {},
): Promise<AnnotatedArchitectureModel> {
  const superTree = await superprojectTreeIfConfigured(repositoryRoot)
  if (superTree !== undefined) {
    return loadSupergraphFromTree(superTree, options)
  }
  const model = annotateArchitecture(await loadArchitecture(repositoryRoot, options), {
    reviewRoot: options.reviewLinks ? repositoryRoot : undefined,
  })
  await Promise.all([
    attachCodeLines(repositoryRoot, model.elements),
    attachStandaloneLinkedProjects(repositoryRoot, model.elements),
  ])
  const findings = architectureFindingsFor(repositoryRoot)
  return findings.length === 0 ? model : { ...model, findings }
}
