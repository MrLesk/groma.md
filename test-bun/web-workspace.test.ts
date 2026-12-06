import { expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { WebPayload } from '../src/viewers/web/payload.ts'
import { startWorkspaceViewer } from '../src/viewers/web/workspace/server.ts'
import { readWorkspace, WORKSPACE_FILE } from '../src/viewers/web/workspace/file.ts'

/** A workspace folder of its own that holds the two fixture projects. Both name their one system `app`. */
async function withWorkspaceFolder<T>(read: (folder: string) => Promise<T>): Promise<T> {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'groma-workspace-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/workspace'), folder, { recursive: true })
    return await read(folder)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

function listProjects(folder: string, projects: Record<string, string>): Promise<void> {
  return writeFile(path.join(folder, WORKSPACE_FILE), JSON.stringify({ projects }))
}

test.concurrent('a workspace file names projects in its order, each by a key an address can carry and a folder of its own', async () => {
  await withWorkspaceFolder(async folder => {
    await listProjects(folder, { second: './second', first: path.join(folder, 'first') })
    expect((await readWorkspace(folder))?.projects.map(project => [project.key, project.root]))
      .toEqual([['second', path.join(folder, 'second')], ['first', path.join(folder, 'first')]])
    // A project opens the same way wherever its folder stands, so a parent's workspace file is not its own.
    expect(await readWorkspace(path.join(folder, 'first'))).toBeUndefined()

    await listProjects(folder, { 'Shop/API': './first' })
    await expect(readWorkspace(folder)).rejects.toThrow('Shop/API')
    // A JSON object lists a key that reads as a number first, whatever the file's order.
    await listProjects(folder, { second: './second', 1: './first' })
    await expect(readWorkspace(folder)).rejects.toThrow('"1"')
    // Two servers for one folder would scan and write the same map.
    await listProjects(folder, { first: './first', again: './second/../first' })
    await expect(readWorkspace(folder)).rejects.toThrow('again')
    await listProjects(folder, {})
    await expect(readWorkspace(folder)).rejects.toThrow(WORKSPACE_FILE)
  })
})

test.concurrent('a workspace server answers each project under its own address from that project alone', async () => {
  await withWorkspaceFolder(async folder => {
    // A folder with two map folders cannot be opened as a project: Groma cannot tell which one holds it.
    await mkdir(path.join(folder, 'two-maps', 'groma'), { recursive: true })
    await mkdir(path.join(folder, 'two-maps', '.groma'))
    await listProjects(folder, { first: './first', second: './second', absent: './absent', 'two-maps': './two-maps' })
    const viewer = await startWorkspaceViewer((await readWorkspace(folder))!, { port: 0 })
    const address = (rest: string) => `${viewer.url}/projects/${rest}`
    /** The title of the system `app` as the project under this key serves it, once its map is ready. */
    const appTitle = async (key: string) => {
      await fetch(address(`${key}/ready`))
      const { world } = await (await fetch(address(`${key}/world.json`))).json() as WebPayload
      return world.elements.find(element => element.id === 'app')?.title
    }
    try {
      const list = await (await fetch(viewer.url)).text()
      expect(list).toContain('href="/projects/first/"')
      expect(list).toContain('href="/projects/second/"')
      // A project whose folder is missing is listed without an address to open.
      expect(list).toContain('./absent')
      expect(list).not.toContain('href="/projects/absent/"')

      // A project that cannot be opened still offers the way back, and the other projects open after it.
      expect(await (await fetch(address('two-maps/'))).text()).toMatch(/<a [^>]*href="\/"/)
      expect([await appTitle('first'), await appTitle('second')]).toEqual(['First app', 'Second app'])
      // The project's page offers the way back to the multi-project view.
      expect(await (await fetch(address('first/'))).text()).toMatch(/<a [^>]*href="\/"/)

      // A project's page reaches its project only from below the trailing slash.
      const bare = await fetch(address('first?system=app'), { redirect: 'manual' })
      expect([bare.status, bare.headers.get('location')]).toEqual([308, '/projects/first/?system=app'])
      expect((await fetch(address('absent/'))).status).toBe(404)
      expect((await fetch(address('unlisted/'))).status).toBe(404)
    } finally {
      await viewer.close()
    }
  })
})
