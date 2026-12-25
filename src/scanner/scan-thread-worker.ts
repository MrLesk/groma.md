import { format } from 'node:util'
import { parentPort, workerData } from 'node:worker_threads'
import { importScanner } from './import-scanner.ts'
import type { ScanMessage, ScanRequest } from './scan-thread.ts'

/* This file is the thread that `scanInThread` starts for one scan. The host ends it once the observation arrives. */

const { entry, id, root, settings, files } = workerData as ScanRequest
const send = (message: ScanMessage) => parentPort!.postMessage(message)

// An open terminal map keeps what the host prints off the screen, but not what a thread prints. So the host prints it.
for (const method of ['debug', 'info', 'log', 'warn', 'error'] as const) {
  console[method] = (...values: unknown[]) => send({ printed: format(...values), method })
}

// The host's AbortSignal cannot enter a thread. Its abort arrives as the only message this thread is ever sent.
const stop = new AbortController()
parentPort!.once('message', () => stop.abort())

const scanner = await importScanner(entry, id)
const observation = await scanner.scan(root, settings, files, {
  signal: stop.signal,
  reportProgress: progress => send({ progress }),
})
send({ observation })
