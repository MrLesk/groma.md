import { readFile, realpath, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { compiledAsset } from './compiled-asset.ts'

const instructionFiles = ['AGENTS.md', 'CLAUDE.md'] as const
const managedBlockPattern = /^<!-- groma:start -->$.*?^<!-- groma:end -->$/gms

// Bump only when the managed instructions change, independently of CLI releases.
const instructionVersion = '2.1.0'
const managedAgentInstructions = `<!-- groma:start -->
<!-- groma-instructions-version: ${instructionVersion} -->
## Architecture map (Groma)

This map covers the project's parts, files, connections, and flows. It can be incomplete or out of date; then the code is right.

- Before searching code for structure, flows, or where changes go, run \`groma view\` alone in a separate shell call (no pipe or chain).
- Non-interactive calls print plain text by default. In an interactive terminal, add \`--plain\` to read the map without opening it.
- Open a listed part, group, or flow with \`groma view <id>\`. Use \`groma view <id> --markdown\` for the full record.
- See a file's part and connections with \`groma view <path>\`.
- Skip it for local edits in known files or unrelated work.
- Change \`groma/\` only with the \`groma\` CLI (see \`groma agent-instructions\`).
<!-- groma:end -->`

/** Printed above the guide index while the stored architecture is still an uncurated first scan. */
export const firstScanAgentNote = 'This architecture is still its first scan: no element has a description or an overview yet. '
  + 'Ask the user whether they want you to curate it.'

/** Guides printed by name; running the command without a name prints the index that routes to them. */
export const agentGuideNames = ['draft', 'inspect', 'structure', 'describe', 'relationships', 'backlog'] as const

function guideSource(name: string): string | URL {
  return compiledAsset('docs', 'agent-instructions', `${name}.md`)
    ?? new URL(`../docs/agent-instructions/${name}.md`, import.meta.url)
}

/** The index when no guide is named, a named guide's Markdown, or undefined for an unknown name. */
export async function readAgentGuide(name: string | undefined): Promise<string | undefined> {
  if (name !== undefined && !(agentGuideNames as readonly string[]).includes(name)) return undefined
  return (await readFile(guideSource(name ?? 'index'), 'utf8')).trimEnd()
}

function missingFile(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

async function existingInstructionFiles(repositoryRoot: string): Promise<string[]> {
  const files = await Promise.all(instructionFiles.map(async name => {
    const file = path.join(repositoryRoot, name)
    try {
      return { file, target: await realpath(file) }
    } catch (error) {
      if (missingFile(error)) return undefined
      throw error
    }
  }))
  const targets = new Set<string>()
  return files.flatMap(candidate => {
    if (candidate === undefined || targets.has(candidate.target)) return []
    targets.add(candidate.target)
    return [candidate.file]
  })
}

function reconcileManagedBlock(content: string): string {
  let found = false
  const reconciled = content.replace(managedBlockPattern, () => {
    if (found) return ''
    found = true
    return managedAgentInstructions
  })
  if (found) return reconciled
  if (content.length === 0) return `${managedAgentInstructions}\n`
  return `${content}${content.endsWith('\n') ? '\n' : '\n\n'}${managedAgentInstructions}\n`
}

function refreshManagedBlock(block: string): string {
  if (block.includes('<!-- groma:start -->', 1)) return block
  // Older installations may predate the version marker. Leave malformed markers alone.
  const version = block.match(/<!-- groma-instructions-version: (\d+\.\d+\.\d+) -->/)?.[1]
  if (!version && block.includes('groma-instructions-version')) return block
  if (version && Bun.semver.order(version, instructionVersion) >= 0) return block
  return block.includes('\r\n') ? managedAgentInstructions.replaceAll('\n', '\r\n') : managedAgentInstructions
}

/** Startup only updates existing registrations. Only init can add a block or create a file. */
export async function refreshAgentInstructions(repositoryRoot: string): Promise<void> {
  for (const name of instructionFiles) {
    const file = path.join(repositoryRoot, name)
    try {
      const content = await readFile(file, 'utf8')
      const updated = content.replace(managedBlockPattern, refreshManagedBlock)
      if (updated !== content) await writeFile(file, updated)
    } catch (error) {
      if (!missingFile(error)) console.warn(`Could not refresh Groma instructions in ${file}:`, error)
    }
  }
}

export async function initializeAgentInstructions(repositoryRoot: string): Promise<void> {
  const existing = await existingInstructionFiles(repositoryRoot)
  const files = existing.length > 0
    ? existing
    : [path.join(repositoryRoot, 'AGENTS.md')]
  await Promise.all(files.map(async file => {
    const content = await readFile(file, 'utf8').catch(error => {
      if (missingFile(error)) return ''
      throw error
    })
    const reconciled = reconcileManagedBlock(content)
    if (reconciled !== content) await writeFile(file, reconciled)
  }))
}
