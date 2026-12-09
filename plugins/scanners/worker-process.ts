import { spawn, type ChildProcess } from 'node:child_process'

export const DEFAULT_TEARDOWN_GRACE_MS = 500
const KILL_SETTLE_MS = 250

function hasExited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null
}

function forceKillProcessTree(child: ChildProcess): void {
  if (hasExited(child)) return
  if (process.platform === 'win32' && child.pid !== undefined) {
    const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    killer.once('error', () => { child.kill('SIGKILL') })
    return
  }
  child.kill('SIGKILL')
}

function waitForChildExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  if (hasExited(child)) return Promise.resolve(true)
  return new Promise(resolve => {
    const done = (exited: boolean) => {
      clearTimeout(timer)
      child.off('exit', onExit)
      child.off('close', onExit)
      resolve(exited)
    }
    const onExit = () => done(true)
    const timer = setTimeout(() => done(hasExited(child)), timeoutMs)
    timer.unref?.()
    child.once('exit', onExit)
    child.once('close', onExit)
  })
}

/**
 * Closes stdin so a stdio worker can exit cleanly, then force-kills the process tree if it is still running after
 * `graceMs`. Active scans have no duration cap; teardown always finishes in bounded time.
 */
export async function terminateChildProcess(
  child: ChildProcess | undefined,
  graceMs = DEFAULT_TEARDOWN_GRACE_MS,
): Promise<void> {
  if (child === undefined || hasExited(child)) return
  try {
    child.stdin?.end()
  } catch {
    // Broken pipes during worker crashes still proceed to process termination.
  }
  if (graceMs > 0 && await waitForChildExit(child, graceMs)) return
  forceKillProcessTree(child)
  await waitForChildExit(child, KILL_SETTLE_MS)
}

/** Runs `onAbort` once if `signal` aborts while a worker operation is active, returning the listener cleanup. */
export function bindAbortTeardown(signal: AbortSignal | undefined, onAbort: () => void): () => void {
  if (signal === undefined) return () => {}
  if (signal.aborted) {
    onAbort()
    return () => {}
  }
  signal.addEventListener('abort', onAbort, { once: true })
  return () => signal.removeEventListener('abort', onAbort)
}
