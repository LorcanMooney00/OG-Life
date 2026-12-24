import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const reload = vi.fn()
const update = vi.fn(async () => {})
let page: EventTarget & { hidden: boolean; fullscreenElement: object | null }
let worker: EventTarget & { controller: unknown; ready: Promise<unknown> }
/** What is in the fields of the page, and whether a form is open. */
let words: string[]
let form: object | null

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  words = []
  form = null
  page = Object.assign(new EventTarget(), {
    hidden: false,
    fullscreenElement: null,
    activeElement: null,
    querySelector: () => form,
    querySelectorAll: () => words.map((value) => ({ value })),
  })
  worker = Object.assign(new EventTarget(), {
    controller: {},
    ready: Promise.resolve({ update }),
  })
  const app = new EventTarget()
  vi.stubGlobal('addEventListener', app.addEventListener.bind(app))
  vi.stubGlobal('dispatchEvent', app.dispatchEvent.bind(app))
  vi.stubGlobal('document', page)
  vi.stubGlobal('navigator', { serviceWorker: worker })
  vi.stubGlobal('location', { reload })
  const history = {
    state: null as unknown,
    replaceState: (state: unknown) => void (history.state = state),
  }
  vi.stubGlobal('history', history)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

async function start() {
  vi.resetModules()
  const app = await import('./newVersion')
  app.showNewVersion()
  return app
}
const arrive = () => worker.dispatchEvent(new Event('controllerchange'))
const touch = () => dispatchEvent(new Event('pointerdown'))
/** The app is put away and taken out again. */
function away(minutes: number) {
  page.hidden = true
  page.dispatchEvent(new Event('visibilitychange'))
  vi.setSystemTime(Date.now() + minutes * 60_000)
  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
}

test('shows a new version at once, and says so to the next start only', async () => {
  expect((await start()).hasReplaced).toBe(false)
  arrive()
  expect(reload).toHaveBeenCalledTimes(1)
  expect((await start()).hasReplaced).toBe(true)
  expect((await start()).hasReplaced).toBe(false)
})

test('waits until the app is opened again once someone is at it', async () => {
  await start()
  touch()
  arrive()
  // Undo is still there for whoever only had a look at something else.
  away(1)
  expect(reload).not.toHaveBeenCalled()
  away(6)
  expect(reload).toHaveBeenCalledTimes(1)
})

test('never takes half-written words, a form or full screen away', async () => {
  await start()
  touch()
  arrive()
  words = ['', 'oat mi']
  away(6)
  words = []
  form = {}
  away(6)
  form = null
  page.fullscreenElement = {}
  away(6)
  expect(reload).not.toHaveBeenCalled()
  page.fullscreenElement = null
  away(6)
  expect(reload).toHaveBeenCalledTimes(1)
})

test('looks for one when an app that was left open is opened again', async () => {
  await start()
  touch()
  away(6)
  await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1))
  expect(reload).not.toHaveBeenCalled()
  arrive()
  expect(reload).toHaveBeenCalledTimes(1)
})

test('has nothing to replace the first time', async () => {
  worker.controller = null
  await start()
  arrive()
  expect(reload).not.toHaveBeenCalled()
})
