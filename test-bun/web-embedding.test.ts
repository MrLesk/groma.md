import assert from 'node:assert/strict'

import { test } from 'bun:test'

import { backlogSearchRequest, bindEmbeddedHost, listenForEmbeddedViews, readBacklogReload } from '../src/viewers/web/embedding.ts'
import type { Camera } from '../src/viewers/web/iso/camera/camera.ts'
import type { WebBootPayload } from '../src/viewers/web/payload.ts'
import { createWebSearch } from '../src/viewers/web/search/model.ts'
import { embeddingEntries, readView, writeView } from '../src/viewers/web/url.ts'

type Message = { source: unknown; data: unknown }

/** A window reduced to what the embedding contract touches; `parent` is itself when the map is opened directly. */
function page(embedded: boolean) {
  const posted: unknown[] = []
  const targetOrigins: string[] = []
  const parent = {
    postMessage: (message: unknown, targetOrigin: string) => {
      posted.push(message)
      targetOrigins.push(targetOrigin)
    },
  }
  let deliver: ((event: Message) => void) | undefined
  const self = {
    parent: undefined as unknown,
    location: new URL('http://localhost/?embed=backlog'),
    addEventListener(_type: string, listener: (event: Message) => void) { deliver = listener },
  }
  self.parent = embedded ? parent : self
  return { window: self as unknown as Window, parent, posted, targetOrigins, deliver: (event: Message) => deliver?.(event), listening: () => deliver !== undefined }
}

test.concurrent('an embedded map announces itself and opens the views its parent posts', () => {
  const embedded = page(true)
  const opened: string[] = []
  listenForEmbeddedViews(embedded.window, search => opened.push(search))

  assert.deepEqual(embedded.posted, [{ gromaReady: true }])
  embedded.deliver({ source: embedded.parent, data: { gromaView: '?component=orders&tab=how' } })
  assert.deepEqual(opened, ['?component=orders&tab=how'])
})

test.concurrent('an embedded map ignores other windows and messages that are not views', () => {
  const embedded = page(true)
  const opened: string[] = []
  listenForEmbeddedViews(embedded.window, search => opened.push(search))

  embedded.deliver({ source: {}, data: { gromaView: '?component=orders' } })
  embedded.deliver({ source: embedded.parent, data: { gromaView: 42 } })
  embedded.deliver({ source: embedded.parent, data: null })
  assert.deepEqual(opened, [])
})

test.concurrent('Cmd/Ctrl+K goes to Backlog only when its address says Backlog opens search, also after the map rewrites it', () => {
  // A Backlog that predates the message frames the map with embed=backlog alone; the map keeps its own search.
  assert.equal(backlogSearchRequest(page(true).window), undefined)

  const world = { elements: [], relationships: [], groups: [], flows: [], drafts: [] } as unknown as WebBootPayload['world']
  const opened = readView(new URL('http://localhost/?embed=backlog&theme=backlog-dark&search=backlog'), world, [])
  // Every later view writes a fresh address that keeps only the entries the embedding page put there.
  const later = { ...readView(new URL('http://localhost/'), world, []), ...embeddingEntries(opened) }
  const backlog = page(true)
  backlog.window.location.search = writeView(later, world, [], '/')
  backlogSearchRequest(backlog.window)?.()
  assert.deepEqual(backlog.posted, [{ gromaOpenSearch: true }])
  // Only Backlog, at the map's own origin, may receive the message; '*' would hand it to any page that frames the map.
  assert.deepEqual(backlog.targetOrigins, ['http://localhost'])
})

function mapCamera() {
  return {
    current: { x: 0, y: 0, k: 1 },
    touched: false,
    track(view: Camera) { this.current = view },
  }
}

test.concurrent('refreshing Backlog restores the selected details and camera only for that page', () => {
  const storage = new Map<string, string>()
  function open(type: 'navigate' | 'reload', component = 'orders', path = '/') {
    const embedded = page(true)
    embedded.window.location.pathname = path
    embedded.window.location.search = `?embed=backlog&component=${component}`
    const parent = Object.assign(new EventTarget(), embedded.parent, {
      location: new URL(`http://localhost/architecture?component=${component}`),
      performance: { getEntriesByType: () => [{ type }] },
    })
    Object.assign(embedded.window, {
      parent, frameElement: {},
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    })
    const camera = mapCamera()
    const reload = readBacklogReload(embedded.window)
    bindEmbeddedHost(embedded.window, { camera, savedCamera: reload?.camera, openView() {}, clearTask() {} })
    return { camera, location: reload?.url ?? embedded.window.location, leave: () => parent.dispatchEvent(new Event('pagehide')) }
  }

  const first = open('navigate')
  const adjusted = { x: 71, y: -15, k: 0.64 }
  // The map writes its own URL after a search. The Backlog address stays on orders.
  const selected = '?embed=backlog&component=wishlist&tab=tasks'
  first.location.search = selected
  first.camera.track(adjusted)
  first.leave()
  const refreshed = open('reload')
  assert.deepEqual(refreshed.camera.current, adjusted)
  assert.ok(refreshed.camera.touched)
  assert.equal(refreshed.location.search, selected)
  refreshed.leave()
  const freshLink = open('navigate')
  assert.ok(!freshLink.camera.touched)
  assert.equal(freshLink.location.search, '?embed=backlog&component=orders')
  freshLink.leave()
  assert.ok(!open('reload', 'billing').camera.touched)
  const again = open('navigate')
  again.leave()
  assert.ok(!open('reload', 'orders', '/projects/storefront/').camera.touched)
})

test.concurrent('Backlog receives the owning project when a search result shares its task ID', () => {
  const embedded = page(true)
  const host = bindEmbeddedHost(embedded.window, { camera: mapCamera(), openView() {}, clearTask() {} })
  const items = ['root', 'checkout'].map(project => ({
    projectKey: project, id: `${project}:TASK-1`, title: `Work on ${project}`, status: 'To Do', assignees: [],
    references: [], modifiedFiles: [], acceptanceCriteriaCompleted: 0, acceptanceCriteriaCount: 0, updatedAt: '',
  }))
  const search = createWebSearch([], [], items)
  for (const title of ['Work on root', 'Work on checkout']) {
    const result = search.find(title)[0]
    assert.ok(result?.kind === 'task')
    host.openTask(result.task.id, items)
  }
  assert.deepEqual(embedded.posted.slice(-2), [
    { gromaOpenTask: { taskId: 'TASK-1', projectKey: 'root' } },
    { gromaOpenTask: { taskId: 'TASK-1', projectKey: 'checkout' } },
  ])
  // A unique task with no files or pins still belongs to the project that supplied it.
  host.openTask('COM-1', [{ ...items[0]!, id: 'COM-1', projectKey: 'commerce' }])
  assert.deepEqual(embedded.posted.at(-1), { gromaOpenTask: { taskId: 'COM-1', projectKey: 'commerce' } })
})
