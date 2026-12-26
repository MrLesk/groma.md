import type { PluginSettings, PluginSettingsAction } from '../../plugins/settings-model.ts'
import type { SavedAsset } from '../../assets.ts'
import type { AddInput, EditArchitectureInput, RemoveInput } from '../../authoring.ts'
import { DraftConflict } from '../../authoring-conflict.ts'
import type { ApproveDraftInput, StoreDrawingInput } from '../../drafts/store.ts'
import type { WorkItemDetails } from '../../types.ts'
import { PUBLISHED_EVENT, PUBLISHED_VERSION_EVENT } from './payload.ts'
import type { WebBootPayload, WebDelivery, WebPayload, WebRevision, WebWorkPayload } from './payload.ts'
import type { SourcePayload } from '../source/read.ts'
import type { CodeFile } from '../source/structure.ts'
import type { TaskDiffPayload } from '../source/diff.ts'

export interface WebDataSource {
  // The two plugin settings functions are present only when the server runs the project's scanners.
  readPluginSettings?(checkUpdates?: boolean): Promise<PluginSettings>
  changePluginSettings?(action: PluginSettingsAction): Promise<PluginSettings>
  onPluginSettings?: (state: PluginSettings) => void
  readWorld(revision?: string, from?: string): Promise<WebPayload>
  readRevisions(): Promise<WebRevision[]>
  readCode(element: string, revision?: string, from?: string): Promise<readonly CodeFile[]>
  readSource(element: string, file: string, revision?: string, from?: string): Promise<SourcePayload>
  readTask(id: string): Promise<WorkItemDetails>
  readTaskDiff(id: string): Promise<TaskDiffPayload>
  /** The writers, absent in the published delivery, which has none. */
  approve?(input: ApproveDraftInput): Promise<void>
  /** Resolves to the id of the draft it stored. */
  storeDrawing?(input: StoreDrawingInput): Promise<string>
  /** Resolves to the id of the record it added. */
  add?(input: AddInput): Promise<string>
  remove?(input: RemoveInput): Promise<void>
  edit?(input: EditArchitectureInput): Promise<void>
  uploadAsset?(file: File): Promise<SavedAsset>
  subscribe(handlers: {
    world(payload: WebPayload): void
    work(payload: WebWorkPayload): void
  }): { close(): void }
}

async function responseJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) throw new Error(await response.text())
  return response.json() as Promise<T>
}

/** Posts a write. A refused write becomes an error that carries the server's message. */
async function post(path: string, body: unknown): Promise<Response> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (path === 'draw' && response.status === 409) throw new DraftConflict()
  if (!response.ok) {
    const message = response.headers.get('Content-Type')?.includes('application/json')
      ? (await response.json() as { message: string }).message
      : await response.text()
    throw new Error(message)
  }
  return response
}

async function send(path: string, body: unknown): Promise<void> {
  await post(path, body)
}

/** Posts a write that adds a record and resolves to the new record's id, which the server answers with. */
async function sendForId(path: string, body: unknown): Promise<string> {
  const response = await post(path, body)
  const { id } = await response.json() as { id: string }
  return id
}

function selected(path: string, values: Record<string, string | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) query.set(key, value)
  }
  return `${path}?${query}`
}

/*
 * Every live address below is relative to the page. The page of a project stands at `/` on its own server and at
 * `/projects/<key>/` on a workspace server, and the same addresses reach that project in both places.
 */

/**
 * The plugin settings of a live map whose server runs the project's scanners. Without them the map shows no Plugins
 * entry, scanning warning or Set up scanners action.
 */
const livePluginSettings: Pick<WebDataSource, 'readPluginSettings' | 'changePluginSettings'> = {
  readPluginSettings: checkUpdates => responseJson(checkUpdates ? 'plugin-settings?updates' : 'plugin-settings'),
  async changePluginSettings(action) {
    const response = await fetch('plugin-settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) })
    if (!response.ok) throw new Error(await response.text())
    return response.json() as Promise<PluginSettings>
  },
}

/** The writers of a live map. Without them the map offers no write controls, as for a published one. */
const liveWriters: Pick<WebDataSource, 'approve' | 'add' | 'remove' | 'edit' | 'uploadAsset'> = {
  approve: input => send('approve', input),
  add: input => sendForId('add', input),
  remove: input => send('remove', input),
  edit: input => send('edit', input),
  async uploadAsset(file) {
    const form = new FormData()
    form.set('file', file)
    const response = await fetch('api/assets', { method: 'POST', body: form })
    if (!response.ok) throw new Error(await response.text())
    return response.json() as Promise<SavedAsset>
  },
}

function liveDataSource(delivery: Extract<WebDelivery, { kind: 'live' }>): WebDataSource {
  return {
    ...delivery.readOnly ? {} : liveWriters,
    ...delivery.readOnly || delivery.isCombined ? {} : { storeDrawing: input => sendForId('draw', input) },
    ...delivery.hasPluginSettings ? livePluginSettings : {},
    readRevisions() {
      return responseJson('revisions.json')
    },
    readWorld(revision, from) {
      return responseJson(selected('world.json', { revision, from }))
    },
    readCode(element, revision, from) {
      return responseJson(selected('code.json', { element, revision, from }))
    },
    readSource(element, file, revision, from) {
      return responseJson(selected('source.json', { element, file, revision, from }))
    },
    readTask(id) {
      return responseJson(selected('task.json', { task: id }))
    },
    readTaskDiff(id) {
      return responseJson(selected('task-diff.json', { task: id }))
    },
    subscribe(handlers) {
      const events = new EventSource('events')
      events.addEventListener('plugin-settings', event => this.onPluginSettings?.(JSON.parse(event.data) as PluginSettings))
      events.addEventListener('world', event => {
        handlers.world(JSON.parse(event.data) as WebPayload)
      })
      events.addEventListener('work', event => {
        handlers.work(JSON.parse(event.data) as WebWorkPayload)
      })
      return { close: () => events.close() }
    },
  }
}

function publishedDataSource(boot: WebBootPayload): WebDataSource {
  let snapshot = boot

  return {
    async readRevisions() {
      return snapshot.revisions
    },
    async readWorld(revision, from) {
      return publishedView(snapshot, revision, from).payload
    },
    async readCode(element, revision, from) {
      return publishedView(snapshot, revision, from).reads.code.find(item => item.element === element)?.files ?? []
    },
    async readSource(_element, file, revision, from) {
      const found = publishedView(snapshot, revision, from).reads.sources.find(item => item.file === file)
      if (found === undefined) throw new Error('Source file not found')
      return found.source
    },
    async readTask() {
      throw new Error('Tasks are unavailable in static Groma')
    },
    async readTaskDiff() {
      throw new Error('Tasks are unavailable in static Groma')
    },
    subscribe(handlers) {
      let checking = false
      let loadingSnapshot = false
      const load = (name: string, done: () => void): void => {
        const script = document.createElement('script')
        script.src = new URL(name, document.baseURI).toString()
        const finish = (): void => {
          done()
          script.remove()
        }
        script.addEventListener('load', finish, { once: true })
        script.addEventListener('error', finish, { once: true })
        document.head.append(script)
      }
      const receive = (event: Event): void => {
        const next = (event as CustomEvent<WebBootPayload>).detail
        if (next.delivery.kind !== 'published' || next.generation <= snapshot.generation) return
        snapshot = next
        handlers.world(next)
      }
      const receiveVersion = (event: Event): void => {
        const generation = (event as CustomEvent<number>).detail
        if (generation <= snapshot.generation || loadingSnapshot) return
        loadingSnapshot = true
        load(`snapshot.js?${generation}`, () => { loadingSnapshot = false })
      }
      const poll = (): void => {
        if (checking) return
        checking = true
        load(`version.js?${Date.now()}`, () => { checking = false })
      }
      window.addEventListener(PUBLISHED_EVENT, receive)
      window.addEventListener(PUBLISHED_VERSION_EVENT, receiveVersion)
      const timer = window.setInterval(poll, 1000)
      return {
        close() {
          window.clearInterval(timer)
          window.removeEventListener(PUBLISHED_EVENT, receive)
          window.removeEventListener(PUBLISHED_VERSION_EVENT, receiveVersion)
        },
      }
    },
  }
}

function publishedView(boot: WebBootPayload, revision?: string, from?: string) {
  if (boot.delivery.kind !== 'published') throw new Error('Published snapshot unavailable')
  const view = boot.delivery.views.find(({ payload }) => payload.revision?.id === revision
    && (payload.comparison === undefined ? undefined : payload.comparison.from?.id ?? '') === from)
  if (view === undefined) throw new Error('This revision is not available in this static Groma')
  return view
}

/** Restore a shared static link before any controller consumes the initial world. */
export function openWebBoot(boot: WebBootPayload, url: Pick<Location, 'search'>): WebBootPayload {
  const params = new URLSearchParams(url.search)
  if (boot.delivery.kind === 'live' || (!params.has('revision') && !params.has('from'))) return boot
  const view = publishedView(boot, params.get('revision') ?? undefined, params.get('from') ?? undefined)
  return { ...view.payload, delivery: boot.delivery, themes: boot.themes }
}

export function createWebDataSource(boot: WebBootPayload): WebDataSource {
  return boot.delivery.kind === 'live' ? liveDataSource(boot.delivery) : publishedDataSource(boot)
}
