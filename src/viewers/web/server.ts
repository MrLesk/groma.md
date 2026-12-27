import type { WorkSource } from '@groma/work-source'

import { defaultWebHost, defaultWebPort, readGromaConfig } from '../../config.ts'
import type { RepositoryInitDependencies } from '../../init-command.ts'
import { createWebSiteRouter } from './workspace/server.ts'

/** What a started server tells its caller, which prints it. */
export interface WebListening {
  /** The address that opens the map from this computer. */
  url: string
  /** Present when `--host` or config.json's `webHost` lets other computers use the server; printed at every start. */
  networkWarning?: string
}

/**
 * The host config.json sets for this server, else this computer only. A project that is not initialized yet, or whose
 * config.json cannot be read, is also served to this computer only: the startup page is what reports that state, so
 * the server must still start.
 */
async function configuredHost(repositoryRoot: string): Promise<string> {
  try {
    return (await readGromaConfig(repositoryRoot)).webHost ?? defaultWebHost
  } catch {
    return defaultWebHost
  }
}

/**
 * The host this start listens on: `--host` when it is given, else the configured host. The setting names what chose the
 * host, so that an error or a warning says what to change.
 */
async function listeningHost(repositoryRoot: string, hostOption: string | undefined): Promise<{ host: string; setting: string }> {
  if (hostOption === undefined) {
    const host = await configuredHost(repositoryRoot)
    return { host, setting: `webHost ${JSON.stringify(host)} in config.json` }
  }
  // An empty host would make the server listen on every address of this computer. config.json refuses it too.
  if (hostOption.trim() === '') throw new Error('--host must be a host name or address')
  return { host: hostOption, setting: `--host ${JSON.stringify(hostOption)}` }
}

/** Whether this computer can listen on the host at all, tried on a port the system picks. */
async function canListenOn(host: string): Promise<boolean> {
  try {
    await Bun.serve({ hostname: host, port: 0, fetch: () => new Response(null) }).stop(true)
    return true
  } catch {
    return false
  }
}

/**
 * Whether the server on this host serves this computer only. Only these exact spellings count. Every other value,
 * even another loopback address, is treated as serving the network, so that `groma web` warns about it.
 */
export function isLoopbackWebHost(host: string): boolean {
  return ['127.0.0.1', 'localhost', '::1'].includes(host)
}

/** The server has no sign-in, so a host that other computers can reach is announced at every start. */
function networkWarning(host: string, setting: string): string | undefined {
  if (isLoopbackWebHost(host)) return undefined
  return [
    "Warning: any computer that can reach this server can read this project's source and use its editing and plugin controls, without signing in.",
    `The cause is ${setting}. Set it to ${JSON.stringify(defaultWebHost)} to serve this computer only.`,
  ].join('\n')
}

/**
 * The two hosts that listen on every network interface are not addresses a browser can open. Each is printed as the
 * loopback address it certainly includes.
 */
const everyInterfaceHosts = new Map([['0.0.0.0', '127.0.0.1'], ['::', '[::1]']])

/**
 * The server of one project, or of a project that lists several. It listens on this computer only unless `host` or the
 * project's own config.json sets another host.
 */
export async function startWebViewer(
  repositoryRoot: string,
  options: {
    port?: number
    /** The value of `--host`. */
    host?: string
    workSource?: WorkSource
    scan?: boolean
    themeFiles?: readonly string[]
    onListening?: (listening: WebListening) => void
    initDependencies?: Partial<RepositoryInitDependencies>
  } = {},
): Promise<{ url: string; close: () => Promise<void> }> {
  const site = await createWebSiteRouter(repositoryRoot, options)
  const { host, setting } = await listeningHost(repositoryRoot, options.host)
  // Bun reports every failure to listen as an occupied port, so for a host this computer cannot listen on the command
  // would offer another port. The default host is not probed: a project that sets no webHost must never be told that
  // its webHost is wrong.
  if (host !== defaultWebHost && !await canListenOn(host)) {
    throw new Error(`Cannot listen on ${setting}. Set it to ${JSON.stringify(defaultWebHost)} or to an address this computer has.`)
  }
  const server = Bun.serve({
    hostname: host,
    port: options.port ?? defaultWebPort,
    // The map's live event stream must stay open between changes.
    idleTimeout: 0,
    fetch: request => site.fetch(request),
  })

  // The printed address is one the server listens on: the host itself, or for a host that listens on every interface
  // the loopback address it includes. `localhost` is not printed for those: the system decides which address it
  // means, and another program can hold the same port there.
  const loopback = everyInterfaceHosts.get(host)
  const url = loopback === undefined ? server.url.origin : `http://${loopback}:${server.port}`
  options.onListening?.({ url, networkWarning: networkWarning(host, setting) })
  await site.open()

  return {
    url,
    async close() {
      // Stop accepting requests, then let the map finish its event streams before dropping idle connections.
      void server.stop()
      try {
        await site.close()
      } finally {
        await server.stop(true)
      }
    },
  }
}
