import { Worker } from 'node:worker_threads'
import type { ScanContext, ScannerSettings, ScanObservation } from '@groma/scanner'

/** What the thread of one scan receives: which scanner to load, and what to scan with it. */
export interface ScanRequest {
  /** The file that exports the scanner. */
  entry: string
  id: string
  root: string
  settings: ScannerSettings
  files: readonly string[]
}

/** What the thread sends back: progress and printed text while it scans, then what the scan returned. */
export type ScanMessage =
  | { progress: string }
  | { printed: string; method: 'debug' | 'info' | 'log' | 'warn' | 'error' }
  | { observation: ScanObservation | undefined }

/**
 * Runs one scan in a thread of its own. A scanner can compute for seconds without a break, and an open viewer has to
 * answer keys meanwhile. The thread ends with the scan: kept for the next one, the threads of all scanners would hold
 * hundreds of megabytes for as long as the viewer is open.
 */
export async function scanInThread(
  request: ScanRequest,
  { signal, reportProgress }: ScanContext,
): Promise<ScanObservation | undefined> {
  const worker = new Worker(new URL('./scan-thread-worker.ts', import.meta.url), { workerData: request })
  const askToStop = () => worker.postMessage('stop')
  signal?.addEventListener('abort', askToStop, { once: true })
  try {
    return await new Promise((resolve, reject) => {
      worker.on('message', (message: ScanMessage) => {
        if ('progress' in message) reportProgress?.(message.progress)
        else if ('printed' in message) console[message.method](message.printed)
        else resolve(message.observation)
      })
      // A scanner that cannot be loaded, or whose scan fails, ends its thread with that error.
      worker.once('error', reject)
    })
  } finally {
    signal?.removeEventListener('abort', askToStop)
    await worker.terminate()
  }
}
