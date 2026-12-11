import assert from 'node:assert/strict'

import { test } from 'bun:test'

import { bindEmbeddedHost, listenForEmbeddedViews } from '../src/viewers/web/embedding.ts'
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

test.concurrent('Backlog receives the owning project when a search result shares its task ID', () => {
  const embedded = page(true)
  const host = bindEmbeddedHost(embedded.window, { openView() {}, clearTask() {} })
  const items = ['root', 'checkout'].map(project => ({
    id: `${project}:TASK-1`, title: `Work on ${project}`, status: 'To Do', assignees: [],
    references: [], modifiedFiles: [], acceptanceCriteriaCompleted: 0, acceptanceCriteriaCount: 0, updatedAt: '',
  }))
  const search = createWebSearch([], [], items)
  for (const title of ['Work on root', 'Work on checkout']) {
    const result = search.find(title)[0]
    assert.ok(result?.kind === 'task')
    host.openTask(result.task.id, { elements: [] }, items)
  }
  assert.deepEqual(embedded.posted.slice(-2), [
    { gromaOpenTask: { taskId: 'TASK-1', projectKey: 'root' } },
    { gromaOpenTask: { taskId: 'TASK-1', projectKey: 'checkout' } },
  ])
})
