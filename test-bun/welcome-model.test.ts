import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { loadWelcomeModel } from '../src/welcome/model.ts'

test.concurrent('at a superproject root the launcher shows the project title and says mounted projects scan on their own', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'groma-launcher-'))
  try {
    expect(await Bun.spawn(['git', 'init', '--quiet', root]).exited).toBe(0)
    await mkdir(path.join(root, 'groma'))
    await writeFile(path.join(root, 'groma/config.json'), JSON.stringify({ scanners: [], projects: ['./service'] }))
    await writeFile(path.join(root, 'groma/project.md'), '---\ntype: Groma Project\ntitle: Orbit\ngroma:\n  profile: architecture\n---\n\nArchitecture for Orbit.\n')
    const model = await loadWelcomeModel(root)
    expect(model.project).toBe('Orbit')
    expect(model.pluginSettings?.notice.message).toContain('Mounted projects')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
