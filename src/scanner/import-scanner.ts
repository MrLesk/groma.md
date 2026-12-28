import { pathToFileURL } from 'node:url'
import type { ScannerPlugin } from '@groma/scanner'

function scannerPlugin(value: unknown, expectedId: string): ScannerPlugin {
  if (value === null || typeof value !== 'object') {
    throw new Error(`scanner ${expectedId} must export one default ScannerPlugin object`)
  }
  const candidate = value as Partial<ScannerPlugin>
  if (candidate.id !== expectedId) {
    throw new Error(`scanner ${expectedId} default export has id ${String(candidate.id)}`)
  }
  if (typeof candidate.scan !== 'function') throw new Error(`scanner ${expectedId} must export a scan function`)
  return candidate as ScannerPlugin
}

/** Loads an installed scanner's code. Every scan thread starts here, so this file imports nothing else of Groma. */
export async function importScanner(entry: string, id: string): Promise<ScannerPlugin> {
  const module: unknown = await import(pathToFileURL(entry).href)
  const exported = module as { default?: unknown }
  return scannerPlugin(exported.default, id)
}
