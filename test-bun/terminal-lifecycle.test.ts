import path from 'node:path'
import { expect, test } from 'bun:test'
import { createTestRenderer } from '@opentui/core/testing'
import { mountWelcome } from '../src/welcome.ts'
import { loadWelcomeModel } from '../src/welcome/model.ts'
import { mountTerminalViewer } from '../src/viewers/tui/terminal-viewer.ts'
import { terminalModel, viewerFixtureRoot } from './helpers.ts'

test.concurrent('welcome waits for terminal suspension before handing off an action', async () => {
  const setup = await createTestRenderer({ width: 120, height: 36 })
  const suspended = Promise.withResolvers<void>()
  let suspending = false
  setup.renderer.suspend = () => { suspending = true; return suspended.promise }
  try {
    const selection = mountWelcome(setup.renderer, await loadWelcomeModel(viewerFixtureRoot), 'launcher', 'suspend')
    let finished = false
    void selection.then(() => { finished = true })
    setup.mockInput.pressEnter()
    await Bun.sleep(0)
    expect(suspending).toBe(true)
    expect(finished).toBe(false)
    suspended.resolve()
    expect(await selection).toBe('web')
  } finally {
    suspended.resolve()
    await setup.dispose()
  }
})

test.concurrent('the launcher keeps project status and shortcuts visible after resizing to 80 by 24', async () => {
  const setup = await createTestRenderer({ width: 200, height: 40 })
  const model = await loadWelcomeModel(viewerFixtureRoot)
  const folder = `/workspaces/${'subproject/'.repeat(7)}${path.basename(viewerFixtureRoot)}`
  try {
    const closed = mountWelcome(setup.renderer, { ...model, folder })
    await setup.renderOnce()
    expect(setup.captureCharFrame()).toContain(folder)
    setup.resize(80, 24)
    await setup.renderOnce()
    const compact = setup.captureCharFrame()
    expect(compact).toContain(model.status)
    expect(compact).toContain('Esc')
    setup.mockInput.pressCtrlC()
    await closed
  } finally {
    await setup.dispose()
  }
})

for (const view of ['welcome', 'map'] as const) {
  test.concurrent(`${view} waits for terminal restoration before reporting close`, async () => {
    const setup = await createTestRenderer({ width: 120, height: 36 })
    const restored = Promise.withResolvers<void>()
    Object.defineProperty(setup.renderer, 'closed', { configurable: true, value: restored.promise })
    try {
      const closed: Promise<unknown> = view === 'welcome'
        ? mountWelcome(setup.renderer, await loadWelcomeModel(viewerFixtureRoot))
        : mountTerminalViewer(setup.renderer, await terminalModel(viewerFixtureRoot)).closed
      let finished = false
      void closed.then(() => { finished = true })
      setup.mockInput.pressCtrlC()
      await Bun.sleep(0)
      expect(setup.renderer.isDestroyed).toBe(true)
      expect(finished).toBe(false)
      restored.resolve()
      await closed
      expect(finished).toBe(true)
    } finally {
      restored.resolve()
      Reflect.deleteProperty(setup.renderer, 'closed')
      await setup.dispose()
    }
  })
}
