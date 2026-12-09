import { reconcileScanObservations } from '../core.ts'
import { loadScannerRegistry, type ScanBatch, type ScanEvent } from './registry.ts'
import { watchObservations } from './source-watch.ts'
import { readGromaConfig } from '../config.ts'
import type { ScanSummary } from '../types.ts'
import type { ProjectReadiness } from './modules/readiness.ts'
import { changePluginSettings, readPluginSettings, type PluginSettings, type PluginSettingsAction } from '../plugins/settings.ts'
import { updateNpmScanners, type ScannerInstallOptions } from './modules/inventory.ts'

export type ScannerProgress =
  | { phase: 'preparing-scanners' | 'updating-architecture' }
  | { phase: 'scanning'; scanners: readonly string[]; details?: Readonly<Record<string, string>> }

function activeScannerDetails(active: ReadonlyMap<string, string | undefined>): Record<string, string> | undefined {
  const details: Record<string, string> = {}
  for (const [id, detail] of active) {
    if (detail !== undefined) details[id] = detail
  }
  return Object.keys(details).length ? details : undefined
}

/** The part of config.json scanning depends on; a change elsewhere, such as a work source, needs no rescan. */
async function scannerSignature(root: string): Promise<string> {
  const { scanners, exclude, useGitignore } = await readGromaConfig(root)
  return JSON.stringify({ scanners, exclude, useGitignore })
}

/** Owns scanner execution, settings state and the one source-adapter subscription for an open viewer. */
export async function createScannerSession(root: string, options: {
  scan?: boolean
  onProgress?: (progress: ScannerProgress) => void
  onSettings?: (settings: PluginSettings) => void
  /** Reports asynchronous errors; startup and change failures reject their promises. */
  onError?: (error: unknown) => void
  onPluginsChanged?: () => void | Promise<void>
  onFold?: (summary: ScanSummary) => void | Promise<void>
  watchesFile?: (file: string) => boolean
} & ScannerInstallOptions = {}) {
  options.onProgress?.({ phase: 'preparing-scanners' })
  let state = await readPluginSettings(root, [], options)
  let checks: ProjectReadiness[] = []
  let watcher: Awaited<ReturnType<typeof watchObservations>> | undefined
  let scannerConfig = ''
  let closed = false
  const updates = new AbortController()
  const sessionAbort = new AbortController()
  let updateCheck: Promise<void> | undefined
  let serial = Promise.resolve()
  const listeners = new Set<(state: PluginSettings) => void>()
  const activeScanners = new Map<string, string | undefined>()

  function scanProgress(event: ScanEvent) {
    if (event.type === 'start') activeScanners.set(event.scanner, undefined)
    else if (event.type === 'progress') {
      if (!activeScanners.has(event.scanner)) return
      activeScanners.set(event.scanner, event.detail)
    } else activeScanners.delete(event.scanner)
    const details = activeScannerDetails(activeScanners)
    options.onProgress?.(activeScanners.size
      ? { phase: 'scanning', scanners: [...activeScanners.keys()], ...(details ? { details } : {}) }
      : { phase: 'preparing-scanners' })
  }
  function publish(next: PluginSettings) {
    if (closed) return
    state = next
    options.onSettings?.(state)
    for (const listener of listeners) listener(state)
  }
  async function report(error: unknown, notifyError = true) {
    const message = error instanceof Error ? error.message : String(error)
    const next = await readPluginSettings(root, checks, options)
    publish({ ...next, notice: { tone: 'error', message } })
    if (notifyError) options.onError?.(error)
  }
  async function fold({ observations, failures }: ScanBatch, files: string[]) {
    if (observations.length) options.onProgress?.({ phase: 'updating-architecture' })
    const summary = await reconcileScanObservations(root, observations)
    if (failures.length) summary.scannerFailures = failures.map(({ scanner, message }) => ({ scanner, message }))
    checks = [
      ...observations.map((observation): ProjectReadiness => ({ id: observation.scanner.id, package: 'found', project: 'ready', message: 'Scan completed.' })),
      ...failures.map((failure): ProjectReadiness => ({ id: failure.scanner, package: 'found', project: 'blocked', message: failure.message })),
    ]
    publish(await readPluginSettings(root, checks, options))
    if (observations.length || failures.length || files.some(file => options.watchesFile?.(file))) await options.onFold?.(summary)
  }
  async function start(scan: boolean) {
    await watcher?.close()
    watcher = undefined
    if (closed) return
    scannerConfig = await scannerSignature(root)
    checks = []
    publish(await readPluginSettings(root, checks, options))
    const registry = await loadScannerRegistry(root, options)
    if (closed) return
    // With no selected scanner, only declaration matching runs; no scan evidence is written.
    watcher = await watchObservations(root, registry, {
      scan,
      signal: sessionAbort.signal,
      onScan: scanProgress,
      onObservations: fold,
      onError: report,
      watchesFile: options.watchesFile,
    })
  }
  function enqueue(action: () => Promise<void>, propagate = false): Promise<void> {
    const next = serial.then(async () => { if (!closed) await action() }).catch(async error => {
      await report(error, !propagate)
      if (propagate) throw error
    })
    serial = next.catch(() => {})
    return next
  }
  function reconfigure() {
    return enqueue(async () => {
      if (await scannerSignature(root) !== scannerConfig) await start(true)
      else await refresh()
    })
  }
  const ready = enqueue(() => start(options.scan !== false), true)
  // One background check belongs to this session. Registry work never joins the startup/close queue.
  function checkUpdates(): Promise<void> {
    if (closed) return Promise.resolve()
    if (updateCheck) return updateCheck
    updateCheck = ready.then(async () => {
      if (!closed && await updateNpmScanners(root, { ...options, signal: updates.signal })) await reconfigure()
    }, () => {}).catch(error => { if (!closed) return report(error) }).finally(() => { updateCheck = undefined })
    return updateCheck
  }
  void checkUpdates()

  /** Refresh local settings immediately; check starts background updates without waiting for them. */
  async function refresh(check = false) {
    if (check) void checkUpdates()
    publish(await readPluginSettings(root, checks, options))
    return state
  }

  return {
    /** Resolves after the initial scan and failure reporting; rejects when session setup fails. */
    ready,
    get state() { return state },
    subscribe(listener: (state: PluginSettings) => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    refresh,
    checkUpdates,
    reconfigure,
    change(action: PluginSettingsAction) {
      return enqueue(async () => {
        if (action.action === 'automatic-updates') {
          await changePluginSettings(root, action, options)
          await refresh(action.enabled)
          return
        }
        // Stop in-flight evidence before a new selection can own source updates.
        await watcher?.close()
        watcher = undefined
        try { await changePluginSettings(root, action, options); await options.onPluginsChanged?.() }
        catch (error) { await start(true); throw error }
        await start(true)
      }, true)
    },
    async close() {
      closed = true
      updates.abort()
      sessionAbort.abort()
      await serial
      await watcher?.close()
    },
  }
}
export type ScannerSession = Awaited<ReturnType<typeof createScannerSession>>
