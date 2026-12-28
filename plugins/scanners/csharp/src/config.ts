import type { ScannerSettings } from '@groma/scanner'

export interface CSharpConfig {
  input?: string
  configuration: string
  maxProjects: number
  maxFiles: number
  timeoutSeconds?: number
}

const defaults = { configuration: 'Debug', maxProjects: 128, maxFiles: 20_000 }
const configName = 'csharp scanner settings'

function optionalPositiveInteger(value: unknown, key: string): number | undefined {
  if (value === undefined) return undefined
  if (!Number.isSafeInteger(value) || Number(value) < 1) throw new Error(`${configName}: ${key} must be a positive integer`)
  return Number(value)
}

function optionalText(value: unknown, key: string): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${configName}: ${key} must be nonempty text`)
  return value
}

export function parseCSharpSettings(config: ScannerSettings = {}): CSharpConfig {
  for (const key of Object.keys(config)) {
    if (!['input', 'timeoutSeconds', ...Object.keys(defaults)].includes(key)) throw new Error(`${configName}: unknown setting ${key}`)
  }
  const input = optionalText(config.input, 'input')
  const configuration = optionalText(config.configuration, 'configuration')
  const timeoutSeconds = optionalPositiveInteger(config.timeoutSeconds, 'timeoutSeconds')
  return {
    ...(input === undefined ? {} : { input }),
    configuration: configuration ?? defaults.configuration,
    maxProjects: optionalPositiveInteger(config.maxProjects, 'maxProjects') ?? defaults.maxProjects,
    maxFiles: optionalPositiveInteger(config.maxFiles, 'maxFiles') ?? defaults.maxFiles,
    ...(timeoutSeconds === undefined ? {} : { timeoutSeconds }),
  }
}
