import { expect, test } from 'bun:test'
import { parseMarkdown } from 'comark'
import { cp, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { collectNodes } from '../src/architecture-markdown.ts'
import { loadArchitecture } from '../src/architecture-reader.ts'
import { writes } from '../src/authoring.ts'
import { GromaFileSystem, gromaDirectories } from '../src/groma-filesystem.ts'
import { initializeGroma } from '../src/initialize.ts'
import { removeDocument, writeDocument } from '../src/markdown-emitter.ts'
import type { MarkdownNode } from '../src/types.ts'

async function bundleMetadata(filesystem: GromaFileSystem): Promise<Record<string, unknown>> {
  return (await parseMarkdown(await filesystem.read('index.md'))).frontmatter
}

async function indexLinks(filesystem: GromaFileSystem): Promise<string[]> {
  const document = await parseMarkdown(await filesystem.read('index.md'))
  const nodes = document.nodes as MarkdownNode[]
  expect(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].some(tag => collectNodes(nodes, tag).length > 0)).toBe(true)
  return collectNodes(nodes, 'a').map(link => String(link[1].href)).sort()
}

for (const directory of gromaDirectories) {
  test.concurrent(`initialization gives a new ${directory} bundle a navigable index`, async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'bundle-index-'))
    try {
      await initializeGroma(root, { directory, projectName: 'Field notes' })
      const filesystem = GromaFileSystem.open(root)
      expect(await indexLinks(filesystem)).toEqual(['project.md'])
      await initializeGroma(root)
      expect(await indexLinks(filesystem)).toEqual(['project.md'])
      expect(await bundleMetadata(filesystem)).toEqual({ okf_version: '0.3' })
    } finally { await rm(root, { recursive: true, force: true }) }
  })

  test.concurrent(`${directory} init changes only the version field, even when prose quotes the old declaration`, async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'bundle-index-'))
    try {
      await initializeGroma(root, { directory, projectName: 'Field notes' })
      const filesystem = GromaFileSystem.open(root)
      const original = await filesystem.read('index.md')
      const index = original.replace('okf_version: "0.3"', `description: 'Read okf_version: "0.2" before upgrading'
okf_version: '0.2'`)
      await writeFile(filesystem.absolute('index.md'), index)
      expect((await initializeGroma(root)).status).toBe('updated')
      const updated = await filesystem.read('index.md')
      expect(updated).toBe(index.replace("okf_version: '0.2'", "okf_version: '0.3'"))
      expect((await initializeGroma(root)).status).toBe('unchanged')
      expect(await filesystem.read('index.md')).toBe(updated)
    } finally { await rm(root, { recursive: true, force: true }) }
  })

  test.concurrent(`${directory} index follows immediate bundle contents through authoring`, async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'bundle-index-'))
    try {
      await cp(path.resolve(import.meta.dir, '../test/fixtures/empty-project'), root, { recursive: true })
      if (directory !== 'groma') await rename(path.join(root, 'groma'), path.join(root, directory))
      const filesystem = GromaFileSystem.open(root)
      await writeFile(filesystem.absolute('index.md'), '---\nokf_version: "0.2"\ntitle: Field notes\nlicense: MIT\n---\n')
      expect((await initializeGroma(root)).status).toBe('updated')
      expect((await initializeGroma(root)).status).toBe('unchanged')
      const source = '---\ntype: Note\n---\n\nExplains an operating decision.\n'
      await writeDocument(root, filesystem.sourceFilename('decisions.md'), source)
      await writeDocument(root, filesystem.sourceFilename('guides/operations.md'), source)
      await filesystem.write('config.json', '{}\n')
      const actor = await writes.add(root, { thing: 'actor', name: 'Operator', overview: 'Runs the service.' })
      expect(await indexLinks(filesystem)).toEqual(['actors/', 'decisions.md', 'guides/', 'project.md'])
      const index = await filesystem.read('index.md')
      await writeDocument(root, filesystem.sourceFilename('guides/nested/details.md'), source)
      expect(await filesystem.read('index.md')).toBe(index)
      await removeDocument(root, filesystem.sourceFilename('decisions.md'))
      // Git keeps no empty folder, so a link to one would lead nowhere in every other checkout.
      await writes.remove(root, { id: actor })
      expect(await indexLinks(filesystem)).toEqual(['guides/', 'project.md'])
      expect(await bundleMetadata(filesystem)).toEqual({ okf_version: '0.3', title: 'Field notes', license: 'MIT' })
      expect((await loadArchitecture(root)).documents).toEqual([])
      expect(await readFile(filesystem.absolute('guides/operations.md'), 'utf8')).toBe(source)
    } finally { await rm(root, { recursive: true, force: true }) }
  })
}

test.concurrent('a bundle of any OKF version loads its records and leaves out Markdown that is no concept', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'bundle-index-'))
  try {
    await cp(path.resolve(import.meta.dir, '../test/fixtures/validate'), root, { recursive: true })
    const records = await loadArchitecture(root)
    const filesystem = GromaFileSystem.open(root)
    await writeFile(filesystem.absolute('index.md'), '---\nokf_version: "9.1"\n---\n')
    await filesystem.write('drafts/README.md', '# How we plan\n')
    await filesystem.write('.notes/scratch.md', '---\ntype: C4 Actor\n---\n')
    expect(await loadArchitecture(root)).toEqual(records)
    await initializeGroma(root)
    expect(await bundleMetadata(filesystem)).toEqual({ okf_version: '9.1' })

    const buyer = await filesystem.read('actors/buyer.md')
    await filesystem.write('actors/buyer.md', buyer.replace(/^type: C4 Actor\r?\n/m, ''))
    await expect(loadArchitecture(root)).rejects.toThrow('actors/buyer.md')
  } finally { await rm(root, { recursive: true, force: true }) }
})
