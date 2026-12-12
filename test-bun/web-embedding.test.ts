import assert from 'node:assert/strict'

import { test } from 'bun:test'

import { bindEmbeddedHost, listenForEmbeddedViews } from '../src/viewers/web/embedding.ts'
import type { Camera } from '../src/viewers/web/iso/camera/camera.ts'
import { createWebSearch } from '../src/viewers/web/search/model.ts'

type Message = { source: unknown; data: unknown }

/** A window reduced to what the embedding contract touches; `parent` is itself when the map is opened directly. */
function page(embedded: boolean) {
  const posted: unknown[] = []
  const parent = { postMessage: (message: unknown) => { posted.push(message) } }
  let deliver: ((event: Message) => void) | undefined
  const self = {
    parent: undefined as unknown,
    location: new URL('http://localhost/?embed=backlog'),
    document: { getElementById: () => null },
    addEventListener(_type: string, listener: (event: Message) => void) { deliver = listener },
  }
  self.parent = embedded ? parent : self
  return { window: self as unknown as Window, parent, posted, deliver: (event: Message) => deliver?.(event), listening: () => deliver !== undefined }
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

function mapCamera() {
  return {
    current: { x: 0, y: 0, k: 1 },
    touched: false,
    track(view: Camera) { this.current = view },
  }
}

test.concurrent('refreshing Backlog restores the last map position and zoom only for that page', () => {
  const storage = new Map<string, string>()
  function open(type: 'navigate' | 'reload', component = 'orders') {
    const embedded = page(true)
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
    const host = bindEmbeddedHost(embedded.window, { camera, openView() {}, clearTask() {} })
    return { camera, host, leave: () => parent.dispatchEvent(new Event('pagehide')) }
  }

  const first = open('navigate')
  const adjusted = { x: 71, y: -15, k: 0.64 }
  first.camera.track(adjusted)
  first.leave()
  const refreshed = open('reload')
  assert.deepEqual(refreshed.camera.current, adjusted)
  assert.ok(refreshed.host.restoredCamera)
  refreshed.leave()
  const freshLink = open('navigate')
  assert.ok(!freshLink.host.restoredCamera)
  freshLink.leave()
  assert.ok(!open('reload', 'billing').host.restoredCamera)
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
