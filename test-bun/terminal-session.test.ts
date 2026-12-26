import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'bun:test'
import { createTestRenderer } from '@opentui/core/testing'

import { noComponentsTitle } from '../src/empty-world.ts'
import type { Point, WorldElement } from '../src/types.ts'
import { ZOOMS, ZOOM_NAMES, type Zoom } from '../src/viewers/tui/map/zoom.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { mountTerminalViewer, type TerminalViewer } from '../src/viewers/tui/terminal-viewer.ts'
import { SCREEN, navigationWorld, repositoryRoot, sheetScene, terminalModel, worldOf } from './helpers.ts'

/** What reads the project for the viewer. */
type Host = NonNullable<Parameters<typeof mountTerminalViewer>[2]>

/** The viewer in a terminal without a screen, which the tests drive with keys and the mouse. */
class Session {
  readonly viewer: TerminalViewer
  private readonly terminal: Awaited<ReturnType<typeof createTestRenderer>>

  private constructor(terminal: Session['terminal'], model: TerminalViewModel, host: Host) {
    this.terminal = terminal
    this.viewer = mountTerminalViewer(terminal.renderer, model, host)
  }

  static async run(model: TerminalViewModel, steps: (session: Session) => Promise<void>, host: Host = {}): Promise<void> {
    const terminal = await createTestRenderer(SCREEN)
    const session = new Session(terminal, model, host)
    try {
      await steps(session)
    } finally {
      session.viewer.destroy()
      await terminal.dispose()
    }
  }

  get keys() { return this.terminal.mockInput }
  get mouse() { return this.terminal.mockMouse }

  resize(width: number, height: number): void { this.terminal.resize(width, height) }

  /** The rows of the terminal once the map stands still. */
  async rows(): Promise<string[]> {
    await Bun.sleep(300)
    await this.terminal.renderOnce()
    return this.terminal.captureCharFrame().split('\n')
  }

  async shows(text: string): Promise<boolean> {
    return (await this.rows()).some(row => row.includes(text))
  }

  /** The cell where a text starts on the map. */
  async placeOf(text: string): Promise<Point> {
    const [, ...rows] = await this.rows()
    const row = rows.findIndex(line => line.includes(text))
    assert.ok(row >= 0, `${text} is not on the map`)
    return { x: rows[row]!.indexOf(text), y: row + 1 }
  }

  /** What the top row says: the way to the chosen element, and the zoom, which alone has another ground there. */
  async topRow(): Promise<{ path: string; zoom: Zoom }> {
    await this.terminal.renderOnce()
    const { spans } = this.terminal.captureSpans().lines[0]!
    const grounds = ZOOMS.map(zoom => spans.find(({ text }) => text.includes(ZOOM_NAMES[zoom]))!.bg.toInts().join())
    const zoom = ZOOMS.find((_, index) => grounds.filter(ground => ground === grounds[index]).length === 1)!
    return { path: this.terminal.captureCharFrame().split(/ {2,}/)[0]!.trim(), zoom }
  }
}

test.concurrent('every zoom key zooms', () => Session.run(navigationWorld(), async session => {
  const { keys } = session
  const presses: [() => void, Zoom][] = [
    [() => keys.pressKey('1'), 'system'],
    [() => keys.pressKey('+'), 'containers'],
    [() => keys.pressKey('='), 'components'],
    [() => keys.pressEnter(), 'close-up'],
    [() => keys.pressKey('-'), 'components'],
    [() => keys.pressKey('_'), 'containers'],
    [() => keys.pressBackspace(), 'system'],
    [() => keys.pressKey('4'), 'close-up'],
    [() => keys.pressKey('3'), 'components'],
    [() => keys.pressKey('2'), 'containers'],
  ]
  for (const [press, zoom] of presses) {
    press()
    assert.equal((await session.topRow()).zoom, zoom)
  }
}))

test.concurrent('the mouse chooses, zooms and moves the map beside an open pane', () => Session.run(navigationWorld(), async session => {
  const { keys, mouse } = session
  keys.pressKey('3')
  keys.pressKey('t')
  const name = await session.placeOf('▪ pmid')
  await mouse.click(name.x + 2, name.y)
  assert.deepEqual(await session.topRow(), { path: 'alpha › cleft › pmid', zoom: 'components' })
  await mouse.doubleClick(name.x + 2, name.y)
  assert.equal((await session.topRow()).zoom, 'close-up')

  const card = await session.placeOf('pmid')
  await mouse.drag(card.x, card.y, card.x - 7, card.y)
  assert.deepEqual(await session.placeOf('pmid'), { x: card.x - 7, y: card.y })

  for (let event = 0; event < 4; event += 1) await mouse.scroll(card.x, card.y, 'down', { modifiers: { ctrl: true } })
  assert.equal((await session.topRow()).zoom, 'components', 'one turn of the wheel is one zoom')
  const row = (await session.rows())[0]!
  await mouse.click(row.indexOf(ZOOM_NAMES.system), 0)
  assert.deepEqual(await session.topRow(), { path: 'alpha', zoom: 'system' })
}))

test.concurrent('a live update keeps the zoom and the chosen element, and lets go of one that is gone', () => Session.run(navigationWorld(), async session => {
  const update = (change: (elements: WorldElement[]) => WorldElement[]) => {
    const world = navigationWorld()
    const next = { ...world, elements: change(world.elements) }
    session.viewer.update({ ...next, sheet: sheetScene(next) })
  }
  session.keys.pressKey('3')
  const name = await session.placeOf('pmid')
  await session.mouse.click(name.x, name.y)
  update(elements => elements.map(element => element.id === 'pmid' ? { ...element, title: 'renamed' } : element))
  assert.deepEqual(await session.topRow(), { path: 'alpha › cleft › renamed', zoom: 'components' })
  update(elements => elements.filter(element => element.id !== 'pmid'))
  assert.deepEqual(await session.topRow(), { path: '', zoom: 'components' })
}))

test.concurrent('an open search goes on in an updated architecture', () => Session.run(navigationWorld(), async session => {
  const { keys, viewer } = session
  const without = (...gone: string[]) => {
    const world = navigationWorld()
    const next = { ...world, elements: world.elements.filter(({ id }) => !gone.includes(id)) }
    viewer.update({ ...next, sheet: sheetScene(next) })
  }
  const chosen = async () => (await session.topRow()).path.split(' › ').at(-1)
  for (const key of ['3', '/', 'p', 'r']) keys.pressKey(key)
  assert.equal(await chosen(), 'pright')
  without('pright')
  assert.notEqual(await chosen(), 'pright')
  keys.pressBackspace()
  const best = await chosen()
  keys.pressArrow('down')
  without('pright', (await chosen())!)
  assert.equal(await chosen(), best, 'the best match takes the place of the one that is gone')
}))

const flowsFixture = path.join(repositoryRoot, 'test/fixtures/flows')

test.concurrent('an update without the step that is read shows the whole flow, and one without the flow lights nothing', async () => {
  const model = await terminalModel(flowsFixture)
  const flow = model.flows[0]!
  await Session.run(model, async session => {
    const { keys, viewer } = session
    keys.pressKey('t')
    keys.pressArrow('down')
    keys.pressEnter()
    for (const _ of flow.steps) keys.pressKey('s')
    assert.ok(await session.shows(`${flow.steps.length}/${flow.steps.length}`), 'the last step is read')
    viewer.update({ ...model, flows: [{ ...flow, steps: flow.steps.slice(0, 1) }] })
    assert.ok(await session.shows('1 step'))
    viewer.update({ ...model, flows: [] })
    assert.ok(!await session.shows(flow.title))
  })
})

test.concurrent('the invitation of an emptied project stays while a flow was lit', async () => {
  const model = await terminalModel(flowsFixture)
  await Session.run(model, async session => {
    session.keys.pressKey('t')
    session.keys.pressArrow('down')
    session.keys.pressEnter()
    await session.rows()
    session.viewer.update(worldOf([]))
    assert.ok(await session.shows(noComponentsTitle))
  })
})

const sourceFile = 'src/part.ts'
const sourceHost: Host = {
  readStructure: async () => [{ file: sourceFile, declarations: [{ kind: 'function', name: 'savePart', line: 1, visibility: 'public', entry: true }] }],
  readSource: async () => ({ source: 'export function savePart() {}' }),
}

function worldWithSource(): TerminalViewModel {
  const world = navigationWorld()
  const elements = world.elements.map(element => element.id === 'pmid' ? { ...element, code: [{ scanner: 'typescript', file: sourceFile }] } : element)
  return { ...world, elements }
}

/** Opens the How tab of the component with the source. */
async function openHow(session: Session): Promise<void> {
  session.keys.pressKey('3')
  const name = await session.placeOf('pmid')
  await session.mouse.click(name.x, name.y)
  session.keys.pressKey('d')
  session.keys.pressTab()
  assert.ok(await session.shows('savePart'))
}

test.concurrent('Work previews the current task reason before its paths even when an earlier read finishes last', async () => {
  const items = ['one', 'two'].map(id => ({
    id, title: id, status: 'Active', assignees: [], references: [], modifiedFiles: [`${id}.ts`],
    acceptanceCriteriaCount: 0, acceptanceCriteriaCompleted: 0, updatedAt: '',
  }))
  const work = { statuses: ['New', 'Active', 'Done'], defaultStatus: 'New', items }
  const first = Promise.withResolvers<void>()
  const readTask = async (id: string) => {
    if (id === 'one') await first.promise
    const description = `Reason for ${id}: filtering the list of trusted authorities removes valid certificates
from the local configuration. Developers then lose access to the repository.

More details`
    return { id, description, acceptanceCriteria: [], definitionOfDone: [], implementationPlan: '', implementationNotes: '', comments: [] }
  }
  await Session.run({ ...navigationWorld(), work }, async session => {
    session.keys.pressKey('w')
    session.keys.pressArrow('down')
    first.resolve()
    const rows = await session.rows()
    const reason = rows.findIndex(row => row.includes('Reason for two'))
    const consequence = rows.findIndex(row => row.includes('repository.'))
    assert.ok(reason >= 0 && consequence > reason)
    assert.ok(consequence < rows.findIndex(row => row.includes('two.ts')))
    assert.ok(!rows.some(row => row.includes('More details')))
    assert.ok(!rows.some(row => row.includes('Reason for one')))
  }, { readTask })
})

const revision = { id: 'a1b2c3', shortId: 'a1b2', date: '2026-01-01', subject: 'Earlier', body: '' }

test.concurrent('the How tab reads its declarations again from a revision that opens slowly', async () => {
  const model = worldWithSource()
  const readRevision = async () => {
    await Bun.sleep(50)
    return { ...model, revision }
  }
  await Session.run(model, async session => {
    await openHow(session)
    session.keys.pressKey('h')
    assert.ok(await session.shows('Earlier'))
    session.keys.pressEnter()
    assert.ok((await session.rows())[0]!.includes('Earlier'), 'the map shows the revision')
    session.keys.pressKey('d')
    assert.ok(await session.shows('savePart'))
  }, { ...sourceHost, listRevisions: async () => [revision], readRevision })
})

test.concurrent('the commits are listed only when the reader asks for them, and one that cannot be read leaves the map as it is', async () => {
  const unreadable = { ...revision, id: 'd4e5f6', shortId: 'd4e5', subject: 'Record the previous architecture of Payments' }
  let lists = 0
  const host: Host = {
    listRevisions: async () => {
      lists += 1
      return [revision, unreadable]
    },
    readRevision: async () => { throw new Error('No architecture in this commit') },
  }
  await Session.run(navigationWorld(), async session => {
    const { keys } = session
    keys.pressKey('3')
    const place = await session.placeOf('pmid')
    assert.equal(lists, 0)
    keys.pressKey('h')
    await session.rows()
    keys.pressArrow('down')
    assert.ok(await session.shows('Payments'))
    keys.pressEnter()
    const rows = await session.rows()
    const marked = rows.findIndex(row => row.includes('Unsupported'))
    assert.ok(rows[marked - 1]?.includes('Payments'), 'the list marks that commit')
    keys.pressKey('h')
    assert.deepEqual(await session.placeOf('pmid'), place)
  }, host)
})

test.concurrent('a commit given up while it opens leaves the shown one as it is, and opens when it is asked for again', async () => {
  const slow = { ...revision, id: 'd4e5f6', shortId: 'd4e5', subject: 'Slow' }
  const reading = Promise.withResolvers<void>()
  const model = worldWithSource()
  // The host reads code from the commit it was asked for last.
  let asked: string | undefined
  const host: Host = {
    listRevisions: async () => [revision, slow],
    readRevision: async id => {
      asked = id
      if (id === slow.id) await reading.promise
      return { ...model, revision: id === slow.id ? slow : revision }
    },
    readStructure: async (...of) => asked === slow.id ? [] : sourceHost.readStructure!(...of),
  }
  await Session.run(model, async session => {
    const { keys } = session
    keys.pressKey('h')
    await session.rows()
    keys.pressEnter()
    await session.rows()
    keys.pressKey('h')
    await session.rows()
    keys.pressArrow('down')
    keys.pressEnter()
    keys.pressArrow('up')
    keys.pressEnter()
    reading.resolve()
    assert.ok((await session.rows())[0]!.includes('Earlier'), 'the map stays at the shown commit')
    await openHow(session)
    keys.pressKey('h')
    await session.rows()
    keys.pressArrow('down')
    keys.pressEnter()
    assert.ok((await session.rows())[0]!.includes('Slow'), 'the other commit opens')
  }, host)
})

test.concurrent('a source that took the place of the map stands beside it once the terminal is wide enough', () => Session.run(worldWithSource(), async session => {
  await openHow(session)
  session.keys.pressArrow('down')
  session.keys.pressEnter()
  assert.ok(await session.shows('export function savePart'))
  assert.ok(!await session.shows('pfar'))
  session.resize(170, SCREEN.height)
  assert.ok(await session.shows('pfar'))
}, sourceHost))
