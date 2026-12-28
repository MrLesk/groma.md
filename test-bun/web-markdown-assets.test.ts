import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { EditorSelection, EditorState } from '@codemirror/state'
import { EMPTY_WORK_SNAPSHOT } from '@groma/work-source'

import { loadArchitecture } from '../src/architecture-reader.ts'
import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import { exportWebViewer } from '../src/viewers/web/export.ts'
import { createWebMapSession } from '../src/viewers/web/map-session.ts'
import {
  applyBlockStyleSpec,
  blockStyleOptions,
  currentBlockStyleLabel,
  insertCalloutSpec,
  insertCodeFenceSpec,
  insertLinkSpec,
  insertTableSpec,
  toggleInlineMarkSpec,
  toggleLinePrefixSpec,
} from '../src/viewers/web/markdown/commands.ts'
import {
  buildMarkdownRecords,
  readSavedEditorMode,
  saveEditorMode,
} from '../src/viewers/web/markdown/context.ts'
import { createDetailsHistoryStack } from '../src/viewers/web/markdown/details-history.ts'
import { htmlToMarkdown } from '../src/viewers/web/markdown/html-to-markdown.ts'
import { renderMarkdownHtml } from '../src/viewers/web/markdown/render-markdown.ts'
import { markdownCss } from '../src/viewers/web/markdown/styles.ts'
import { bundleRenderer } from '../src/viewers/web/runtime.ts'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value) },
  }
}

async function emptyRepoFixture(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'groma-md-assets-'))
  await cp(path.resolve(import.meta.dir, '../test/fixtures/source-view'), root, { recursive: true })
  const git = (...args: string[]) => execFileSync(
    'git',
    ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args],
    { cwd: root, encoding: 'utf8' },
  )
  git('init', '--quiet')
  git('add', '.')
  git('commit', '--quiet', '-m', 'Initial fixture')
  return root
}

test.concurrent('rich Markdown overviews round-trip across edits while preserving level-two sections and asset links', async () => {
  const root = await emptyRepoFixture()
  try {
    const richOverview = [
      '### Request pipeline',
      '',
      'Handles **incoming** orders with `orders` validation and ![flow](assets/order-flow.png).',
      '',
      '- [x] Validate payload',
      '- [ ] Emit receipt',
      '',
      '> [!NOTE]',
      '> Coordinates with TASK-694.',
      '',
      '| Stage | Latency |',
      '| --- | --- |',
      '| Parse | 2ms |',
      '',
      '```mermaid',
      'flowchart LR',
      '  A --> B',
      '```',
    ].join('\n')

    await writes.edit(root, { id: 'orders', overview: richOverview })
    const afterFirst = await loadAnnotatedArchitecture(root)
    const orders = afterFirst.elements.find(item => item.id === 'orders')!
    expect(orders.overview).toBe(richOverview)

    const updatedOverview = richOverview.replace('Emit receipt', 'Send receipt notification')
    await writes.edit(root, { id: 'orders', overview: updatedOverview })
    const afterSecond = await loadAnnotatedArchitecture(root)
    expect(afterSecond.elements.find(item => item.id === 'orders')?.overview).toBe(updatedOverview)

    // Renaming a container moves its components' paths while preserving bundle-relative assets/... links
    await writes.edit(root, { id: 'api', newId: 'storefront-api' })
    const moved = (await loadAnnotatedArchitecture(root)).elements.find(item => item.id === 'orders')!
    expect(moved.overview).toContain('![flow](assets/order-flow.png)')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.concurrent('assets upload, ignore C4 scanning, serve with SVG CSP sandboxing, support workspace mounts, and copy during export', async () => {
  const root = await emptyRepoFixture()
  const exportDir = await mkdtemp(path.join(os.tmpdir(), 'groma-export-assets-'))
  let session: Awaited<ReturnType<typeof createWebMapSession>> | undefined
  let mountedSession: Awaited<ReturnType<typeof createWebMapSession>> | undefined
  try {
    session = await createWebMapSession(root, {
      scan: false,
      workSource: {
        async read() { return EMPTY_WORK_SNAPSHOT },
        async readItem() { throw new Error('No task') },
        watch() { return { close() {} } },
      },
    })

    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
    const form = new FormData()
    form.set('file', new File([pngBytes], 'Architecture Diagram.png', { type: 'image/png' }))
    const uploadRes = await session.fetch(new Request('http://localhost/api/assets', { method: 'POST', body: form }))
    expect(uploadRes.status).toBe(201)
    const savedPng = await uploadRes.json() as { filename: string; relativePath: string; markdown: string }
    expect(savedPng.filename).toBe('Architecture-Diagram.png')
    expect(savedPng.relativePath).toBe('assets/Architecture-Diagram.png')
    expect(savedPng.markdown).toBe('![Architecture Diagram](assets/Architecture-Diagram.png)')

    // OKF index.md lists assets/ and C4 concept loading ignores files inside assets/
    const indexText = await readFile(path.join(root, 'groma/index.md'), 'utf8')
    expect(indexText).toContain('[assets/](<assets/>)')
    await writeFile(path.join(root, 'groma/assets/stray-notes.md'), '# Not an OKF record\n')
    const loaded = await loadArchitecture(root)
    expect(loaded.documents.some(doc => doc.sourceFilename.includes('assets/'))).toBe(false)

    // SVG upload and CSP sandbox header on GET /assets/*
    const svgForm = new FormData()
    svgForm.set('file', new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'badge.svg', { type: 'image/svg+xml' }))
    const svgUpload = await session.fetch(new Request('http://localhost/api/assets', { method: 'POST', body: svgForm }))
    expect(svgUpload.status).toBe(201)

    const svgGet = await session.fetch(new Request('http://localhost/assets/badge.svg'))
    expect(svgGet.status).toBe(200)
    expect(svgGet.headers.get('Content-Type')).toBe('image/svg+xml')
    expect(svgGet.headers.get('Content-Security-Policy')).toContain('sandbox')
    expect(svgGet.headers.get('X-Content-Type-Options')).toBe('nosniff')

    // Unreferenced upload should NOT be copied during export
    const unusedForm = new FormData()
    unusedForm.set('file', new File([pngBytes], 'unused.png', { type: 'image/png' }))
    await session.fetch(new Request('http://localhost/api/assets', { method: 'POST', body: unusedForm }))

    // Path traversal is rejected
    const traversal = await session.fetch(new Request('http://localhost/assets/..%2Fproject.md'))
    expect(traversal.status).toBe(404)

    // Workspace mount routing (/projects/shop/api/assets and /projects/shop/assets/*)
    mountedSession = await createWebMapSession(root, {
      scan: false,
      mount: { basePath: '/projects/shop', workspaceUrl: '/' },
      workSource: {
        async read() { return EMPTY_WORK_SNAPSHOT },
        async readItem() { throw new Error('No task') },
        watch() { return { close() {} } },
      },
    })
    const mountedGet = await mountedSession.fetch(new Request('http://localhost/projects/shop/assets/Architecture-Diagram.png'))
    expect(mountedGet.status).toBe(200)
    expect(new Uint8Array(await mountedGet.arrayBuffer())).toEqual(pngBytes)

    // Reference Architecture-Diagram.png in an element overview and export static site
    await writes.edit(root, { id: 'orders', overview: `Overview with ${savedPng.markdown}.` })
    const exported = await exportWebViewer(root, exportDir)
    await exported.close()

    expect(existsSync(path.join(exportDir, 'assets/Architecture-Diagram.png'))).toBe(true)
    expect(existsSync(path.join(exportDir, 'assets/unused.png'))).toBe(false)
  } finally {
    await mountedSession?.close()
    await session?.close()
    await rm(root, { recursive: true, force: true })
    await rm(exportDir, { recursive: true, force: true })
  }
})

test.concurrent('CodeMirror commands, mode persistence, fixed 140px dropdown, and HTML paste keep untouched Markdown exact', () => {
  const storage = memoryStorage()
  expect(readSavedEditorMode(storage)).toBe('write')
  saveEditorMode('split', storage)
  expect(readSavedEditorMode(storage)).toBe('split')

  // Fixed-width 140px text-style dropdown rule prevents toolbar layout shift
  expect(markdownCss).toContain('.md-style-trigger')
  expect(markdownCss).toContain('width: 140px; flex: 0 0 140px;')
  expect(blockStyleOptions(false).map(item => item.id)).toEqual(['p', 'h3', 'h4', 'h5', 'h6'])
  expect(blockStyleOptions(true).map(item => item.id)).toEqual(['p', 'h2', 'h3', 'h4', 'h5', 'h6'])

  // Untouched lines stay byte-for-byte identical when formatting a target line
  const untouched = 'Keep rounded-b-[9px] and <Tag prop="1"/> and 1) list numbering exact.'
  let state = EditorState.create({
    doc: `Section title\n\n${untouched}`,
    selection: EditorSelection.cursor(4),
  })
  state = state.update(applyBlockStyleSpec(state, 'h3')).state
  expect(currentBlockStyleLabel(state)).toBe('Heading 3')
  expect(state.doc.toString()).toBe(`### Section title\n\n${untouched}`)

  // Inline mark toggle wraps and unwraps cleanly
  let inline = EditorState.create({
    doc: 'validate payload',
    selection: EditorSelection.range(0, 8),
  })
  inline = inline.update(toggleInlineMarkSpec(inline, '**', 'bold')).state
  expect(inline.doc.toString()).toBe('**validate** payload')
  inline = inline.update(toggleInlineMarkSpec(inline, '**', 'bold')).state
  expect(inline.doc.toString()).toBe('validate payload')

  // Checklist, link, callout, code fence, and table commands
  let listState = EditorState.create({ doc: 'First\nSecond', selection: EditorSelection.range(0, 12) })
  listState = listState.update(toggleLinePrefixSpec(listState, 'task')).state
  expect(listState.doc.toString()).toBe('- [ ] First\n- [ ] Second')

  const linked = EditorState.create({ doc: 'Docs', selection: EditorSelection.range(0, 4) })
  expect(linked.update(insertLinkSpec(linked, 'https://groma.md')).state.doc.toString()).toBe('[Docs](https://groma.md)')

  const callout = EditorState.create({ doc: 'Important constraint', selection: EditorSelection.range(0, 20) })
  expect(callout.update(insertCalloutSpec(callout, 'IMPORTANT')).state.doc.toString()).toContain('> [!IMPORTANT]\n> Important constraint')

  const fence = EditorState.create({ doc: '' })
  expect(fence.update(insertCodeFenceSpec(fence, 'mermaid')).state.doc.toString()).toContain('```mermaid\nflowchart LR')
  expect(fence.update(insertTableSpec(fence, 2, 3)).state.doc.toString()).toContain('| Column 1 | Column 2 | Column 3 |')

  // Rich HTML paste-as-Markdown clamps headings to OKF-valid levels
  const pasted = htmlToMarkdown(
    '<h1>Service Overview</h1><p>Calls <strong>Orders</strong> via <a href="https://example.com">HTTP</a>.</p><ul><li>Fast</li></ul>',
    { minHeadingLevel: 3 },
  )
  expect(pasted).toBe('### Service Overview\n\nCalls **Orders** via [HTTP](https://example.com).\n\n- Fast')
})

test.concurrent('sanitized Markdown renderer auto-links C4 and Backlog IDs, normalizes assets, and Back stack restores scroll', async () => {
  const root = await emptyRepoFixture()
  try {
    await mkdir(path.join(root, 'groma/flows'), { recursive: true })
    const world = await loadAnnotatedArchitecture(root)
    const records = buildMarkdownRecords(world, [
      {
        id: 'TASK-694',
        title: 'Upgrade Web Overview editors',
        status: 'In Progress',
        assignees: ['@antigravity'],
        references: ['orders'],
        modifiedFiles: ['src/orders.ts'],
        acceptanceCriteriaCompleted: 0,
        acceptanceCriteriaCount: 4,
        updatedAt: '2026-12-09T08:00:00Z',
      },
    ])

    const html = await renderMarkdownHtml([
      'Coordinates orders with @shop and TASK-694 while editing `orders` in src/orders.ts.',
      '',
      'Returns Task<CommandResult> to callers.',
      '',
      'Explicit link: [Orders](../systems/shop/containers/api/components/orders.md "orders")',
      '',
      '![Diagram](../../assets/arch.png)',
      '',
      '> [!TIP]',
      '> Safe tip',
      '',
      '<script>alert(1)</script>',
      '',
      '[bad](javascript:alert(1))',
    ].join('\n'), records)

    expect(html).toContain('href="?component=orders" data-nav-kind="component" data-nav-id="orders"')
    expect(html).toContain('href="?system=shop" data-nav-kind="system" data-nav-id="shop"')
    expect(html).toContain('href="?task=TASK-694" data-nav-kind="task" data-nav-id="TASK-694"')
    // Code spans and file paths like src/orders.ts are not auto-linked, and <Type> generics stay intact
    expect(html).toContain('<code>orders</code> in src/orders.ts.')
    expect(html).toContain('Returns Task&lt;CommandResult&gt; to callers.')
    // Relative asset paths normalize to bundle-root assets/...
    expect(html).toContain('src="assets/arch.png"')
    // Callouts render without unsafe attributes and scripts/javascript URLs are sanitized
    expect(html).toContain('md-callout-tip')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('href="javascript:')

    // #details Back stack pushes, updates scrollTop on duplicate push, pops LIFO, and clears
    const stack = createDetailsHistoryStack<string>()
    stack.push({ state: 'orders', title: 'Orders', scrollTop: 140 })
    stack.push({ state: 'orders', title: 'Orders', scrollTop: 220 })
    expect(stack.size).toBe(1)
    stack.push({ state: 'shop', title: 'Shop', scrollTop: 45 })
    expect(stack.size).toBe(2)
    expect(stack.pop()).toEqual({ state: 'shop', title: 'Shop', scrollTop: 45 })
    expect(stack.pop()).toEqual({ state: 'orders', title: 'Orders', scrollTop: 220 })
    stack.push({ state: 'api', title: 'Api', scrollTop: 12 })
    stack.clear()
    expect(stack.peek()).toBeUndefined()

    // Browser bundle compiles cleanly with CodeMirror 6 and Markdown modules
    const bundle = await bundleRenderer()
    expect(bundle).toContain('groma.markdownEditorMode')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
