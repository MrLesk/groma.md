import { execFile } from 'node:child_process'
import { access, realpath } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseScanObservation, type CodeFile, type ScanContext, type ScanObservation, type SourceReference } from '@groma/scanner'
import { bindAbortTeardown, terminateChildProcess } from '../../worker-process.ts'
import { moduleSources } from './sources.ts'

const packagedWorker = fileURLToPath(new URL(`../dist/${process.platform}-${process.arch}/worker${process.platform === 'win32' ? '.exe' : ''}`, import.meta.url))

export interface GoScanOptions {
  worker?: string
}

interface GoRunOptions {
  env?: NodeJS.ProcessEnv
  input?: string
  signal?: AbortSignal
}

export function run(
  command: string,
  args: string[],
  root: string,
  { env = process.env, input, signal }: GoRunOptions = {},
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, {
      cwd: root, env, encoding: 'utf8', maxBuffer: Infinity,
    }, (error, stdout, stderr) => {
      unbindAbort()
      if (error) reject(new Error(stderr.trim() || stdout.trim() || error.message, { cause: error }))
      else resolve(stdout)
    })
    const unbindAbort = bindAbortTeardown(signal, () => {
      void terminateChildProcess(child, 0)
    })
    child.stdin?.on('error', () => { /* execFile reports early process termination. */ })
    if (input !== undefined) child.stdin?.end(input)
  })
}

async function workerPath(options: GoScanOptions): Promise<string> {
  const worker = options.worker ?? packagedWorker
  try { await access(worker) }
  catch { throw new Error('GO_WORKER_MISSING: Install the packaged Go scanner for this platform, or build it with bun plugins/scanners/go/build.ts.') }
  return worker
}

/** The module's go.mod needs no check: it is among the files that selected the module. */
export async function checkGoReadiness(moduleRoot: string, options: GoScanOptions = {}) {
  const root = await realpath(moduleRoot)
  const worker = await workerPath(options)
  return { root, worker }
}

/** The worker parses each referenced file and applies the shared outline rules. */
export async function readGoCodeStructure(repositoryRoot: string, references: readonly SourceReference[],
  options: GoScanOptions = {}): Promise<CodeFile[]> {
  const worker = await workerPath(options)
  return JSON.parse(await run(worker, ['outline', repositoryRoot], repositoryRoot, { input: JSON.stringify(references) }))
}

/**
 * Scans one module from its files, relative to its directory: the worker reads its go.mod and the Go source sources.ts
 * selects among them, then applies the build context.
 */
export async function scanGoSource(
  moduleRoot: string,
  options: GoScanOptions,
  files: readonly string[],
  context?: ScanContext,
): Promise<ScanObservation> {
  const { root, worker } = await checkGoReadiness(moduleRoot, options)
  try {
    return parseScanObservation(await run(worker, [root], root, {
      input: JSON.stringify(moduleSources(files)),
      signal: context?.signal,
    }))
  } catch (error) {
    throw new Error(`GO_SOURCE_INVALID: No observation was produced. Check Go source syntax and module declarations. ${error}`)
  }
}
