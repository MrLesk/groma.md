import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { bundledTheme } from '../src/themes/bundled.ts'
import { loadThemes } from '../src/themes/configured.ts'
import { AUTO_THEME, shownTheme } from '../src/themes/definition.ts'
import { cloneTheme, disableTheme, enableTheme } from '../src/themes/management.ts'
import { renderPage } from '../src/viewers/web/page.ts'
import type { WebBootPayload } from '../src/viewers/web/payload.ts'
import { createProjectSite } from '../src/viewers/web/project-site.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/empty-project')

async function project(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-themes-'))
  await cp(fixture, root, { recursive: true })
  return root
}

test.concurrent('a cloned theme with one changed value loads beside the bundled themes, and an incomplete or malformed theme file fails', async () => {
  const root = await project()
  try {
    const cloned = await cloneTheme(root, 'dark', 'midnight')
    const file = path.join(root, cloned.source!)
    const definition = JSON.parse(await readFile(file, 'utf8'))
    definition.palette.paper = '#0B1020'
    await writeFile(file, JSON.stringify(definition))
    await disableTheme(root, 'blueprint')

    const themes = await loadThemes(root)
    expect(themes.map(theme => theme.id)).toEqual(['light', 'dark', 'midnight'])
    expect(themes[2]!.palette.paper).toBe('#0B1020')
    expect(themes[2]!.palette.ink).toBe(themes[1]!.palette.ink)

    // A theme taken out of the picker keeps its file, and a later clone of the same id must not replace it.
    await disableTheme(root, 'midnight')
    await expect(cloneTheme(root, 'dark', 'midnight')).rejects.toThrow('already exists')
    expect(JSON.parse(await readFile(file, 'utf8')).palette.paper).toBe('#0B1020')
    await expect(cloneTheme(root, 'dark', 'auto')).rejects.toThrow()

    await enableTheme(root, cloned)
    delete definition.palette.ink
    await writeFile(file, JSON.stringify(definition))
    await expect(loadThemes(root)).rejects.toThrow('palette.ink')

    // A slip in the JSON says which file to open.
    await writeFile(file, '{ "title": "Midnight",, }')
    await expect(loadThemes(root)).rejects.toThrow(cloned.source!)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('the picker offers exactly the enabled themes, and Auto shows the first one of each appearance', async () => {
  const root = await project()
  try {
    await cloneTheme(root, 'dark', 'midnight')
    await disableTheme(root, 'dark')
    const themes = await loadThemes(root)
    const page = renderPage({
      project: { title: 'Shop' }, world: { elements: [], relationships: [], flows: [], drafts: [] }, work: { items: [] }, pins: [],
      revisions: [], revision: null, delivery: { kind: 'live' }, themes,
    } as unknown as WebBootPayload)
    const offered = [...page.matchAll(/class="[^"]*theme-option[^"]*"[^>]*data-theme-mode="([^"]+)"/g)].map(match => match[1])
    expect(offered).toEqual([AUTO_THEME, 'light', 'blueprint', 'midnight'])
    expect(shownTheme(AUTO_THEME, themes, false).id).toBe('light')
    expect(shownTheme(AUTO_THEME, themes, true).id).toBe('blueprint')
  } finally { await rm(root, { recursive: true, force: true }) }
})

test.concurrent('ephemeral session theme files serve both uninitialized setup and embedded map pages without changing config.json', async () => {
  const root = await project()
  const uninitialized = await mkdtemp(path.join(os.tmpdir(), 'groma-setup-themes-'))
  const tempThemes = await mkdtemp(path.join(os.tmpdir(), 'groma-ephemeral-themes-'))
  try {
    const baseDark = bundledTheme('dark')!
    const backlogDarkFile = path.join(tempThemes, 'backlog-dark.theme.json')
    await writeFile(backlogDarkFile, JSON.stringify({
      title: 'Backlog dark',
      scheme: 'dark',
      chromeOpacity: 0.72,
      palette: { ...baseDark.palette, paper: '#08121B', highlight: '#00C0C9' },
    }))
    const configPath = path.join(root, 'groma', 'config.json')
    expect(existsSync(configPath)).toBe(false)

    // Uninitialized repository serves Groma setup with the ephemeral theme CSS and query-theme selector.
    const setupSite = await createProjectSite(uninitialized, { scan: false, themeFiles: [backlogDarkFile] })
    await setupSite.open()
    const setupHtml = await (await setupSite.fetch(new Request('http://127.0.0.1:4747/?embed=backlog&theme=backlog-dark'))).text()
    await setupSite.close()
    expect(setupHtml).toContain('[data-theme="backlog-dark"]')
    expect(setupHtml).toContain('#08121B')

    // Initialized repository serves the embedded map with the ephemeral theme and hides #theme without writing config.json.
    const mapSite = await createProjectSite(root, { scan: false, themeFiles: [backlogDarkFile] })
    await mapSite.open()
    const mapHtml = await (await mapSite.fetch(new Request('http://127.0.0.1:4747/?embed=backlog&theme=backlog-dark'))).text()
    await mapSite.close()
    expect(mapHtml).toContain('data-embed="backlog"')
    // The map must already use the requested palette while render.js is still loading.
    expect(mapHtml.match(/<html[^>]*>/)?.[0]).toContain('data-theme="backlog-dark"')
    expect(mapHtml).toContain('[data-theme="backlog-dark"]')
    expect(mapHtml).toContain('#08121B')
    expect(mapHtml).toContain('body[data-embed="backlog"] #theme')
    expect(mapHtml).toContain('body[data-embed="backlog"] .header-context:not(:has(.header-home)) #stats .project-name')
    expect(existsSync(configPath)).toBe(false)

    const malformedFile = path.join(tempThemes, 'broken.theme.json')
    await writeFile(malformedFile, '{ "title": "Broken", }')
    await expect(loadThemes(root, [malformedFile])).rejects.toThrow(malformedFile)
  } finally {
    await Promise.all([
      rm(root, { recursive: true, force: true }),
      rm(uninitialized, { recursive: true, force: true }),
      rm(tempThemes, { recursive: true, force: true }),
    ])
  }
})
