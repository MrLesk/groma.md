import path from 'node:path'
import { ModuleKind, ModuleResolutionKind, type API, type CompilerOptions } from 'typescript/async'
import { SyntaxKind, type SourceFile } from 'typescript/ast'
import type { ScanContext, ScanDiagnostic, ScanHttpEndpoint, ScanHttpRequest, ScanSymbol, ScanOperation, ScanInvocation } from '@groma/scanner'

import { closeCompilerApi, compilerApi, disposeProgramSafely } from './compiler.ts'
import { bindAbortTeardown } from '../../worker-process.ts'
import { buildOutputs, typescriptProjects, type TypeScriptProject } from './projects.ts'
import { resolvedImports } from './source-imports.ts'
import { sourceOperations } from './source-operations.ts'
import { exportSymbols } from './source-symbols.ts'
import { nativeChecker, syntax } from './native-checker.ts'
import { sourceBuildEntries } from '../../entry-points/source.ts'
import { inBatches } from '../../http-checker.ts'
import type { SourceEntry } from '../../entry-points/javascript.ts'
import { packagePaths, type BuildOutput } from '../../workspace-packages.ts'

export interface SourceAnalysis {
  file: string
  imports: string[]
  symbols: ScanSymbol[]
}

type ProjectEvidence = {
  entries: SourceEntry[]
  files: SourceAnalysis[]
  operations: ScanOperation[]
  invocations: ScanInvocation[]
  httpEndpoints: ScanHttpEndpoint[]
  httpRequests: ScanHttpRequest[]
}

/** Everything the programs state, with the build outputs that map built files back to their source. */
type SourceEvidence = ProjectEvidence & { diagnostics: ScanDiagnostic[]; buildOutputs: BuildOutput[] }

function unique<Fact>(facts: Fact[]): Fact[] {
  return [...new Map(facts.map(fact => [JSON.stringify(fact), fact])).values()]
}

/**
 * A program that compiles a NestJS controller without the file creating its application, such as a check outside
 * every config or the controller's own library config, places its routes in the controller's own file
 * (./http-controllers.ts). Where another program places the same route in its application, that reading stands.
 */
function placedEndpoints(endpoints: readonly ScanHttpEndpoint[], operationFiles: ReadonlyMap<string, string>): ScanHttpEndpoint[] {
  const route = ({ operation, method, path }: ScanHttpEndpoint) => JSON.stringify([operation, method, path])
  const unplaced = ({ order, operation }: ScanHttpEndpoint) => order !== undefined && order.application === operationFiles.get(operation)
  const placed = new Set(endpoints.filter(endpoint => !unplaced(endpoint)).map(route))
  return unique(endpoints.filter(endpoint => !unplaced(endpoint) || !placed.has(route(endpoint))))
}

/**
 * The facts of every program, where a file two programs compile states its facts twice: one operation per id, every
 * invocation claim so core can detect conflicting resolutions, each request once and each route as placed.
 */
function mergedEvidence(programs: readonly ProjectEvidence[]): ProjectEvidence {
  const operations = [...new Map(programs.flatMap(program => program.operations).map(operation => [operation.id, operation])).values()]
  return {
    entries: programs.flatMap(program => program.entries),
    files: programs.flatMap(program => program.files),
    operations,
    invocations: programs.flatMap(program => program.invocations),
    httpEndpoints: placedEndpoints(programs.flatMap(program => program.httpEndpoints),
      new Map(operations.map(operation => [operation.id, operation.file]))),
    httpRequests: unique(programs.flatMap(program => program.httpRequests)),
  }
}

function projectProgressLabel(repositoryRoot: string, project: TypeScriptProject): string {
  if (!project.key) return 'unconfigured files'
  return path.relative(repositoryRoot, project.key).split(path.sep).join('/')
}

function remainingLooseFiles(
  repositoryRoot: string,
  candidates: readonly string[],
  programs: readonly ProjectEvidence[],
): string[] {
  const analyzed = new Set<string>()
  for (const program of programs) {
    for (const file of program.files) analyzed.add(path.resolve(repositoryRoot, file.file))
  }
  return candidates.filter(file => !analyzed.has(file))
}

/**
 * Each compiler project resolves its own aliases; only the selected `paths` become evidence. The configs and workspace
 * manifests read are those among the scanner's `files`.
 */
export async function analyzeSourceFiles(
  repositoryRoot: string,
  paths: string[],
  files: readonly string[],
  context?: ScanContext,
): Promise<SourceEvidence> {
  if (paths.length === 0) return { ...mergedEvidence([]), diagnostics: [], buildOutputs: [] }
  context?.signal?.throwIfAborted()
  let api = compilerApi(repositoryRoot)
  let tainted = false
  const unbindAbort = bindAbortTeardown(context?.signal, () => {
    tainted = true
    void closeCompilerApi(api, 0)
  })
  try {
    const { projects, diagnostics } = await typescriptProjects(api, repositoryRoot, paths, files)
    const outputs = buildOutputs(repositoryRoot, projects)
    const workspacePaths = await packagePaths(repositoryRoot, outputs, files)
    // A file's imports come from its own config's program, whose aliases it is written for; a file no config owns
    // takes them from any program that reaches it.
    const configured = new Set(projects.flatMap(project => project.config === undefined ? [] : project.files.map(file => path.resolve(file))))
    const filenames = paths.map(file => path.resolve(repositoryRoot, file))
    const programs: ProjectEvidence[] = []
    for (const project of projects) {
      context?.signal?.throwIfAborted()
      if (!project.config) {
        project.files = remainingLooseFiles(repositoryRoot, project.files, programs)
        if (!project.files.length) continue
      }
      if (tainted) {
        await closeCompilerApi(api, 0)
        api = compilerApi(repositoryRoot)
        tainted = false
      }
      context?.reportProgress?.(projectProgressLabel(repositoryRoot, project))
      const { evidence, disposed } = await analyzeProject(api, repositoryRoot, filenames, project, workspacePaths, configured)
      programs.push(evidence)
      tainted = !disposed
    }
    return { ...mergedEvidence(programs), diagnostics, buildOutputs: outputs }
  } catch (error) {
    tainted = true
    throw error
  } finally {
    unbindAbort()
    await closeCompilerApi(api, tainted ? 0 : undefined)
  }
}

/**
 * A program lives for one project's analysis. Its evidence is plain data, so the program and the source trees fetched
 * for it are released before the next project is compiled: a repository of many projects then needs the memory of its
 * largest one, not of all of them together.
 */
async function analyzeProject(
  api: API, repositoryRoot: string, filenames: readonly string[], project: TypeScriptProject, workspacePaths: Record<string, string[]>,
  configured: ReadonlySet<string>,
): Promise<{ evidence: ProjectEvidence; disposed: boolean }> {
  const options: CompilerOptions = project.config?.options ?? {
    noLib: true, types: [], allowJs: true,
    moduleResolution: ModuleResolutionKind.Bundler, module: ModuleKind.Preserve,
  }
  // Repository packages resolve to their source without node_modules; an identical key in the config's own paths wins.
  const program = await api.createProgram(project.files,
    { ...options, paths: { ...workspacePaths, ...options.paths }, noEmit: true })
  // A project can also import another project's files. Filter the selection in scanner order
  // by what this program actually compiled before requesting source trees from the worker.
  if (project.files.length < filenames.length) {
    const key = (file: string) => program.getCanonicalFileName(path.normalize(file))
    const included = new Set((await program.getSourceFileNames()).map(key))
    filenames = filenames.filter(file => included.has(key(file)))
  }
  const sources = await inBatches(filenames, file => program.getSourceFile(file))
  const selectedProgramSources = sources.filter((source): source is SourceFile => source !== undefined)
  // The program's selected files by the compiler's path, so an import is matched to its file without loading it.
  const selectedFiles = new Map(selectedProgramSources.map(source =>
    [source.path, path.relative(repositoryRoot, source.fileName).split(path.sep).join('/')]))
  // One adapter per program shares answers across calls, HTTP, imports and entry points.
  const checker = nativeChecker(program.getProject().checker)
  const evidence = await sourceOperations(repositoryRoot, selectedProgramSources, checker)
  const owned = new Set(project.files.map(file => path.resolve(file)))
  const readsImports = ({ fileName }: SourceFile) => owned.has(path.resolve(fileName)) || !configured.has(path.resolve(fileName))
  const files = await inBatches(selectedProgramSources.filter(readsImports), async source => {
    const file = selectedFiles.get(source.path)!
    const imports = await resolvedImports(source, checker, selectedFiles)
    return { file, imports, symbols: exportSymbols(file, source) }
  })
  const entries = await sourceBuildEntries(repositoryRoot, { ...syntax, SyntaxKind }, checker, selectedProgramSources)
  const disposed = await disposeProgramSafely(program)
  return { evidence: { files, ...evidence, entries }, disposed }
}
