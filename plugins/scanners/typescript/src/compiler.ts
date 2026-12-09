import type { ChildProcess } from 'node:child_process'
import os from 'node:os'
import { API } from 'typescript/async'

import { DEFAULT_TEARDOWN_GRACE_MS, terminateChildProcess } from '../../worker-process.ts'

const DISPOSE_TIMEOUT_MS = 1000

/**
 * The compiler SDK for a repository. Its first request starts the compiler, a Go program, as a child process. Go lets
 * its heap grow to about twice the memory it still uses before it collects garbage. With a memory limit it collects
 * harder as the heap nears the limit instead, which keeps the compiler near or below a quarter of the machine's memory
 * and leaves the rest to the scanner and everything else running; scans that stay below the limit cost no extra time.
 * A program whose compiler needs more than the limit still finishes, much more slowly. A GOMEMLIMIT already in groma's
 * environment wins. Only the compiler gets the limit: other scanners start Go programs of their own while this one runs.
 *
 * The SDK accepts `env` only through patches/typescript@7.1.1-rc.patch. When the SDK is upgraded, recreate that patch
 * with `bun patch typescript@<version>`; removing `env` here instead would silently drop the limit.
 */
export function compilerApi(repositoryRoot: string): API {
  const limit = `${Math.floor(os.totalmem() / 4 / 2 ** 20)}MiB`
  return new API({ cwd: repositoryRoot, env: { ...process.env, GOMEMLIMIT: process.env.GOMEMLIMIT ?? limit } })
}

interface InternalCompilerApi {
  client?: {
    process?: ChildProcess
    close?: () => Promise<void>
  }
}

/**
 * Closes the SDK session and ensures its underlying `tsc` process exits. `api.close()` disposes active snapshots over
 * JSON-RPC before closing stdin and never kills the child process, whereas this dedicated worker is exiting immediately.
 */
export async function closeCompilerApi(api: API, graceMs = DEFAULT_TEARDOWN_GRACE_MS): Promise<void> {
  const internal = api as unknown as InternalCompilerApi
  const child = internal.client?.process
  api.clearSourceFileCache()
  await Promise.all([
    internal.client?.close?.().catch(() => {}),
    terminateChildProcess(child, graceMs),
  ])
}

/**
 * Bounds `program.dispose()` so a poisoned `checkerPool` mutex inside `tsgo` can never deadlock the scanner. Returns
 * `false` when the `API` worker failed to release the program and should be replaced before compiling another project.
 */
export async function disposeProgramSafely(
  program: { dispose(): Promise<void> },
  timeoutMs = DISPOSE_TIMEOUT_MS,
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      program.dispose().then(() => true, () => false),
      new Promise<boolean>(resolve => {
        timer = setTimeout(() => resolve(false), timeoutMs)
        timer.unref?.()
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
