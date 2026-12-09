import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { combineObservations } from '../../observations.ts'
import { bindAbortTeardown, terminateChildProcess } from '../../worker-process.ts'
import {
  parseScanObservation,
  type CodeFile,
  type ScanContext,
  type ScanObservation,
  type ScannerPlugin,
  type ScannerSettings,
  type SourceReference,
} from '@groma/scanner'
import { exists, readRustProject, rustProjects, rustSourceFiles, rustTimeoutSeconds, type RustInput } from './project.ts'

const executable = fileURLToPath(new URL(
  `../dist/bin/${process.platform}-${process.arch}/groma-rust-scanner${process.platform === 'win32' ? '.exe' : ''}`,
  import.meta.url,
))

interface WorkerRunOptions {
  cwd: string
  timeoutSeconds?: number
  signal?: AbortSignal
}

interface WorkerTermination {
  timedOut: boolean
  timeoutSeconds?: number
  code: number | null
  signal: NodeJS.Signals | null
  elapsedSeconds: string
  stderr: string
}

function workerFailureMessage(outcome: WorkerTermination): string {
  const detail = outcome.stderr.trim().replace(/^RUST_ANALYSIS_FAILED:\s*/, '')
  if (outcome.timedOut) {
    const signalPart = outcome.signal ? `, signal ${outcome.signal}` : ''
    const stderrPart = detail ? `: ${detail}` : ''
    return `worker timed out after ${outcome.timeoutSeconds}s (elapsed ${outcome.elapsedSeconds}s${signalPart})${stderrPart}; increase scanners.rust.settings.timeoutSeconds if this project needs longer`
  }
  const status = outcome.signal !== null ? `terminated by signal ${outcome.signal}` : `exited with code ${outcome.code}`
  return detail ? `${detail} (${status} after ${outcome.elapsedSeconds}s)` : `worker ${status} after ${outcome.elapsedSeconds}s`
}

/** Checks that the worker is installed, and returns the crate graph of the Cargo project `settings.manifest` names. */
export async function checkRustReadiness(
  repositoryRoot: string, settings: ScannerSettings, files: readonly string[], worker = executable,
): Promise<RustInput> {
  rustTimeoutSeconds(settings)
  if (!await exists(worker)) {
    throw new Error('RUST_WORKER_MISSING: Install the packaged Rust scanner, or build it with bun plugins/scanners/rust/build.ts.')
  }
  return readRustProject(path.resolve(repositoryRoot), settings, files)
}

/**
 * Scans one Cargo project. The worker follows module declarations on disk, so it receives the Rust files among the
 * scanner's files and reads no other module file.
 */
export async function scanRustSource(
  repositoryRoot: string,
  settings: ScannerSettings,
  files: readonly string[],
  worker = executable,
  signal?: AbortSignal,
): Promise<ScanObservation> {
  const root = path.resolve(repositoryRoot)
  const timeoutSeconds = rustTimeoutSeconds(settings)
  const input = await checkRustReadiness(root, settings, files, worker)
  const selectedManifest = path.relative(root, input.manifest).split(path.sep).join('/') || 'Cargo.toml'
  const sources = files.filter(file => file.endsWith('.rs'))
  try {
    const output = await runWorker(worker, [], { ...input, files: sources }, {
      cwd: path.dirname(input.manifest),
      timeoutSeconds,
      signal,
    })
    return parseScanObservation(output)
  } catch (error) {
    if (signal?.aborted) throw error
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`RUST_ANALYSIS_FAILED (${selectedManifest}): No observation was produced. ${detail}`)
  }
}

export async function readRustCodeStructure(
  repositoryRoot: string,
  references: readonly SourceReference[],
  settings: ScannerSettings = {},
  worker = executable,
): Promise<CodeFile[]> {
  if (references.length === 0) return []
  const timeoutSeconds = rustTimeoutSeconds(settings)
  try {
    const output = await runWorker(worker, ['outline'], { root: repositoryRoot, references }, {
      cwd: repositoryRoot,
      timeoutSeconds,
    })
    return JSON.parse(output)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`RUST_ANALYSIS_FAILED (outline): ${detail}`)
  }
}

/** Runs the native worker with JSON on stdin and returns its JSON output without an arbitrary default deadline. */
function runWorker(worker: string, args: string[], input: unknown, options: WorkerRunOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    const startedAt = performance.now()
    const isScript = /\.[cm]?[jt]s$/.test(worker)
    const child = spawn(isScript ? process.execPath : worker, isScript ? [worker, ...args] : args, {
      cwd: options.cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })

    let stdout = ''
    let stderr = ''
    let timedOut = false
    const timer = options.timeoutSeconds === undefined
      ? undefined
      : setTimeout(() => {
        timedOut = true
        void terminateChildProcess(child, 0)
      }, options.timeoutSeconds * 1000)

    const unbindAbort = bindAbortTeardown(options.signal, () => {
      void terminateChildProcess(child, 0)
    })
    const cleanup = () => {
      clearTimeout(timer)
      unbindAbort()
    }

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => { stdout += chunk })
    child.stderr.on('data', (chunk: string) => { stderr += chunk })
    child.on('error', error => {
      cleanup()
      reject(error)
    })
    child.stdin.on('error', () => { /* Early worker termination is reported on close. */ })
    child.stdin.end(JSON.stringify(input))
    child.on('close', (code, exitSignal) => {
      cleanup()
      if (options.signal?.aborted) {
        const reason = options.signal.reason
        reject(reason instanceof Error ? reason : new Error(String(reason ?? 'Rust scan aborted')))
        return
      }
      if (!timedOut && code === 0 && exitSignal === null) {
        resolve(stdout)
        return
      }
      const elapsedSeconds = ((performance.now() - startedAt) / 1000).toFixed(1)
      reject(new Error(workerFailureMessage({
        timedOut,
        timeoutSeconds: options.timeoutSeconds,
        code,
        signal: exitSignal,
        elapsedSeconds,
        stderr,
      })))
    })
  })
}

const scanner = {
  id: 'rust',
  listSourceFiles: rustSourceFiles,
  checkReadiness: async (root, settings, files) => {
    rustTimeoutSeconds(settings)
    const projects = await rustProjects(root, settings, files)
    if (!projects.length) {
      throw new Error('RUST_PROJECT_MISSING: No Cargo project was found. The Rust scanner reads the Cargo.toml files among its files, or only the one settings.manifest names.')
    }
    for (const manifest of projects) await checkRustReadiness(root, { ...settings, manifest }, files)
  },
  // Each file is parsed alone, so the outline needs no Cargo project.
  readCodeStructure: (root, references, settings = {}) => readRustCodeStructure(root, references, settings),
  scan: async (root, settings, files, context?: ScanContext) => {
    const parts = []
    for (const manifest of await rustProjects(root, settings, files)) {
      context?.signal?.throwIfAborted()
      const key = path.relative(root, manifest).split(path.sep).join('/')
      context?.reportProgress?.(key)
      const observation = await scanRustSource(root, { ...settings, manifest }, files, executable, context?.signal)
      parts.push({ key, observation })
    }
    return combineObservations(parts)
  },
} satisfies ScannerPlugin

export default scanner
