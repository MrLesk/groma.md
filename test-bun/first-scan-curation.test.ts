import assert from 'node:assert/strict'
import { test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { initializeGroma } from '../src/initialize.ts'
import { readRelative, writeTree } from '../test/cli-helpers.ts'
import { firstScanAgentNote, initializeAgentInstructions } from '../src/agent-instructions.ts'
import { firstScanHint, firstScanTitle } from '../src/empty-world.ts'
import type { PluginSettings } from '../src/plugins/settings-model.ts'
import { viewerTheme } from '../src/viewers/tui/atoms/theme.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { initialState } from '../src/viewers/tui/navigation.ts'
import { shownMap } from '../src/viewers/tui/navigation-map.ts'
import { linksLine } from '../src/viewers/tui/panes/bands.ts'
import { emptyState } from '../src/viewers/web/chrome/empty.ts'
import type { WebBootPayload } from '../src/viewers/web/payload.ts'
import { SCREEN, box, worldOf } from './helpers.ts'

const unit = { x: 0, y: 0, width: 1, height: 1 }
const cli = path.resolve(import.meta.dir, '../src/cli.ts')

function firstScan() {
  return worldOf([
    box('shop', 'system', unit, { children: ['observed:app'] }),
    box('app', 'container', unit, { parent: 'observed:shop', children: ['observed:cart'] }),
    box('cart', 'component', unit, { parent: 'observed:app', code: [{ scanner: 'fixture', file: 'src/cart.ts' }] }),
  ])
}

function withProse(prose: { description?: string; overview?: string }) {
  const world = firstScan()
  return { ...world, elements: world.elements.map(element => element.id === 'cart' ? { ...element, ...prose } : element) }
}

function notice(world: ReturnType<typeof firstScan>, revision: string | null = null): string {
  return emptyState({ revision, world, project: undefined } as unknown as WebBootPayload)
}

test.concurrent('the browser shows the first-scan notice only on a live first scan', () => {
  const shown = notice(firstScan())
  assert.match(shown, /<section id="empty" aria-label="Map notice" class="has-architecture first-scan">/)
  assert.ok(shown.includes(`<h1>${firstScanTitle}</h1>`))
  assert.ok(shown.includes(`<p class="hint">${firstScanHint}</p>`))
  assert.match(notice(withProse({ description: 'Holds what a customer wants to buy' })), /<section id="empty"[^>]* hidden>/)
  assert.match(notice(firstScan(), 'a1b2c3'), /<section id="empty"[^>]* hidden>/)
})

/** The row below the terminal's map that tells what to do next while nothing is lit. */
function terminalNotice(world: TerminalViewModel): string {
  const state = initialState(world, SCREEN)
  const { layout } = shownMap(world, state)
  const row = linksLine(viewerTheme(), { world, state, lit: undefined, layout }, SCREEN.width)
  return row.map(part => part.text).join('')
}

test.concurrent('the terminal shows the first-scan notice only on a live first scan, and a scanner that needs attention before it', () => {
  const withScanners = (tone: PluginSettings['notice']['tone']) =>
    terminalNotice({ ...firstScan(), pluginSettings: { notice: { tone, message: 'About the scanners' } } as PluginSettings })
  const revision = { id: 'a1b2c3', shortId: 'a1b2c3', date: '2026-12-25', subject: 'Scan the shop', body: '' }
  assert.ok(terminalNotice(firstScan()).includes(firstScanTitle))
  assert.ok(!terminalNotice(withProse({ description: 'Holds what a customer wants to buy' })).includes(firstScanTitle))
  assert.ok(!terminalNotice({ ...firstScan(), revision }).includes(firstScanTitle))
  assert.ok(withScanners('hint').includes(firstScanTitle))
  assert.ok(withScanners('error').includes('About the scanners'))
})

test.concurrent('setup gives agents the default view and the command for full records', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-first-scan-agents-'))
  try {
    await initializeAgentInstructions(root)
    const instructions = await readRelative(root, 'AGENTS.md')
    assert.ok(instructions.includes('`groma view`'))
    assert.ok(instructions.includes('`groma view <id> --markdown`'))
    assert.match(instructions, /`groma\/` only with the `groma` CLI/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

async function run(cwd: string, ...args: string[]) {
  const child = Bun.spawn([process.execPath, cli, ...args], { cwd, stdout: 'pipe', stderr: 'pipe' })
  assert.equal(await child.exited, 0, await new Response(child.stderr).text())
  return new Response(child.stdout).text()
}

test.concurrent('startup refreshes only older instructions in the selected project', async () => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), 'groma-instructions-'))
  const shop = path.join(workspace, 'shop')
  const block = (version: string) =>
    `<!-- groma:start -->\n<!-- groma-instructions-version: ${version} -->\nOld\n<!-- groma:end -->`
  const header = 'Keep <!-- groma:start --> and <!-- groma:end -->.\n'
    + '<!-- BACKLOG.MD GUIDELINES START -->\nKeep this\n<!-- BACKLOG.MD GUIDELINES END -->\n'
  try {
    await writeTree(workspace, {
      'groma/config.json': JSON.stringify({ projects: ['./shop'] }),
      'AGENTS.md': block('0.0.1'),
      'shop/AGENTS.md': '',
    })
    await initializeGroma(shop, { projectName: 'Shop', directory: 'groma' })
    const installed = (await readRelative(shop, 'AGENTS.md')).trim()
    await writeTree(shop, {
      'AGENTS.md': `${header}${block('2.0.0')}\nFooter`,
      'CLAUDE.md': block('999.0.0'),
    })
    await run(workspace, '--in', 'shop', 'agent-instructions')
    assert.equal(await readRelative(shop, 'AGENTS.md'), `${header}${installed}\nFooter`)
    assert.equal(await readRelative(shop, 'CLAUDE.md'), block('999.0.0'))
    assert.equal(await readRelative(workspace, 'AGENTS.md'), block('0.0.1'))

    const current = installed.replace('<!-- groma:end -->', 'Local edit\n<!-- groma:end -->')
    await writeTree(shop, { 'AGENTS.md': current, 'CLAUDE.md': '<!-- groma:start -->\nLegacy\n<!-- groma:end -->' })
    await run(shop, 'project', 'list', '--json')
    assert.equal(await readRelative(shop, 'AGENTS.md'), current)
    assert.equal(await readRelative(shop, 'CLAUDE.md'), installed)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test.concurrent('a scan and the agent guide index point to curation while nobody has curated the scan', async () => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), 'groma-first-scan-cli-'))
  const root = path.join(workspace, 'shop')
  const component = (prose: string) => `---\ntype: C4 Component\ntitle: Cart\nstatus: stable\ngroma:\n  id: cart\n  parent: app\n  code:\n    - scanner: fixture\n      file: src/cart.ts\n${prose}---\n`
  try {
    await writeTree(root, {
      'groma/index.md': '---\nokf_version: "0.2"\n---\n',
      'groma/project.md': '---\ntype: Groma Project\ntitle: Shop\ngroma:\n  profile: architecture\n---\n\nArchitecture for Shop.\n',
      'groma/config.json': '{ "scanners": [] }\n',
      'groma/systems/shop/system.md': '---\ntype: C4 System\ntitle: Shop\nstatus: stable\ngroma:\n  id: shop\n---\n',
      'groma/systems/shop/containers/app/container.md': '---\ntype: C4 Container\ntitle: app\nstatus: stable\ngroma:\n  id: app\n  parent: shop\n---\n',
      'groma/systems/shop/containers/app/components/cart.md': component(''),
      'src/cart.ts': 'export const cart = []\n',
    })
    await writeTree(workspace, { 'groma/config.json': JSON.stringify({ projects: ['./shop'] }) })
    await writeTree(root, { 'plan.md': `---
title: Checkout
---

## Parts

- [Shop](shop)
  - **Storefront** (container)
    - **Cart** (component)
` })
    await run(root, 'draft', 'plan.md')
    await run(root, 'draft', '--approve', 'checkout')
    const notice = await run(root, 'view', '--plain')
    assert.match(notice, /Uncurated first scan: 1 scanned part/)
    assert.match(notice, /app  app  \(1 part\)/)
    assert.ok(!notice.includes('Storefront'))
    assert.match(notice, /checkout .*0 of 1 linked to code/)
    assert.ok(!notice.includes('src/cart.ts'))
    const hits = await run(root, 'find', 'Cart', '--plain')
    assert.match(hits, /src\/cart.ts .*Observed/)
    assert.match(hits, /storefront .*Draft/)
    const guide = await run(root, 'agent-instructions')
    assert.ok(guide.startsWith(`${firstScanAgentNote}\n\n# groma.md agent guides`))
    assert.ok((await run(workspace, '--in', 'shop', 'agent-instructions')).startsWith(firstScanAgentNote))
    assert.ok(!(await run(root, 'agent-instructions', 'inspect')).includes(firstScanAgentNote))
    assert.ok((await run(root, 'scan')).includes(`${firstScanTitle}. ${firstScanHint}`))

    await writeTree(root, { 'groma/systems/shop/containers/app/components/cart.md': component('description: Holds what a customer wants to buy\n') })
    assert.ok((await run(root, 'agent-instructions')).startsWith('# groma.md agent guides'))
    assert.ok((await run(workspace, '--in', 'shop', 'agent-instructions')).startsWith('# groma.md agent guides'))
    assert.ok(!(await run(root, 'scan')).includes(firstScanTitle))
    const page = await run(root, 'view', '--plain')
    assert.ok(!page.includes('Uncurated first scan'))
    assert.ok(page.includes('src/cart.ts'))
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})
