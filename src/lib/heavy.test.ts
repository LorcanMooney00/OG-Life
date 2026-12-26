import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Heavy } from './heavy'

/** What a browser keeps, one lot on the device and one for each session. */
const storage = () => {
  const kept = new Map<string, string>()
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  }
}
const broken = {
  getItem: () => {
    throw new Error('SecurityError')
  },
  setItem: () => {
    throw new Error('QuotaExceededError')
  },
}
let page: EventTarget & { hidden: boolean }
let window: EventTarget

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('localStorage', storage())
  vi.stubGlobal('sessionStorage', storage())
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** The app starts, after the phone has ended it, or it was loaded again. */
async function start() {
  // Whatever still went on in the page before is gone with that.
  vi.clearAllTimers()
  page = Object.assign(new EventTarget(), { hidden: false })
  window = new EventTarget()
  vi.stubGlobal('document', page)
  vi.stubGlobal('addEventListener', window.addEventListener.bind(window))
  vi.resetModules()
  return import('./heavy')
}
/** Somebody opens it anew, which is another session. */
const openAnew = () => {
  vi.stubGlobal('sessionStorage', storage())
  return start()
}
/** The phone ends the app so many times in the middle of that, and it starts again. */
async function endIn(what: Heavy, times = 1) {
  let app = await start()
  for (let i = 0; i < times; i++) {
    app.heavy(what, () => true)
    app = await start()
  }
  return app
}
/** That goes well, and a moment passes. */
function goWell(app: Awaited<ReturnType<typeof start>>, what: Heavy) {
  app.heavy(what)
  vi.advanceTimersByTime(2000)
}
function putAway() {
  page.hidden = true
  page.dispatchEvent(new Event('visibilitychange'))
}

test('keeps still once two turns in a row have ended the app', async () => {
  const once = await endIn('toBoard')
  expect([once.isStill, once.oneTooMany]).toEqual([false, undefined])
  const twice = await endIn('toBoard')
  expect([twice.isStill, twice.oneTooMany]).toEqual([true, 'toBoard'])
  expect(twice.isLeftOut('start')).toBe(false)
})

test('goes without the scene, or without photos, and all the rest moves', async () => {
  for (const what of ['start', 'photo'] as const) {
    const app = await endIn(what, 2)
    expect([app.isLeftOut(what), app.isStill]).toEqual([true, false])
    await openAnew()
  }
})

test('forgets an end after one that went well', async () => {
  goWell(await endIn('toBoard'), 'toBoard')
  expect((await endIn('toBoard')).isStill).toBe(false)
  expect((await endIn('toBoard')).isStill).toBe(true)
})

test('counts each of them apart', async () => {
  await endIn('toBoard')
  const other = await endIn('opens')
  expect(other.isStill).toBe(false)
  // Before each turn back there is a start and a turn, and those are no excuse for it.
  goWell(other, 'start')
  goWell(other, 'toShelf')
  expect((await endIn('toBoard')).isStill).toBe(true)
})

test('blames what has begun last, and what still goes on after that', async () => {
  const app = await start()
  app.heavy('start', () => true)
  app.heavy('opens', () => true)
  app.heavy('photo')
  expect(ends()).toMatchObject({ now: 'photo' })
  vi.advanceTimersByTime(2000)
  expect(ends()).toMatchObject({ now: 'opens' })
})

test('thinks nothing of an app that is swiped away at rest', async () => {
  for (let i = 0; i < 3; i++) goWell(await start(), 'toBoard')
  expect((await start()).isStill).toBe(false)
  expect(ends()).toEqual({})
})

test('thinks nothing of one that is only opened again much later', async () => {
  const app = await endIn('start')
  app.heavy('start', () => true)
  const note = JSON.parse(localStorage.getItem('og:heavy-ends')!)
  note.since -= 10 * 60_000
  localStorage.setItem('og:heavy-ends', JSON.stringify(note))
  expect((await start()).isLeftOut('start')).toBe(false)
  expect(ends()).toEqual({ start: 1 })
})

test('has its note up until a moment after that is over', async () => {
  let goesOn = true
  const app = await start()
  app.heavy('toBoard', () => goesOn)
  vi.advanceTimersByTime(3000)
  goesOn = false
  vi.advanceTimersByTime(900)
  expect(ends()).toEqual({ now: 'toBoard' })
  vi.advanceTimersByTime(700)
  expect(ends()).toEqual({})
  expect(vi.getTimerCount()).toBe(0)
})

test('keeps it up for the next one, if that begins before it is down', async () => {
  const app = await start()
  app.heavy('toBoard')
  vi.advanceTimersByTime(1000)
  app.heavy('toBoard', () => true)
  vi.advanceTimersByTime(3000)
  expect(ends()).toEqual({ now: 'toBoard' })
})

test('has it down after a while, whatever still goes on', async () => {
  const app = await start()
  app.heavy('start', () => true)
  vi.advanceTimersByTime(21_000)
  expect(ends()).toEqual({})
  expect(vi.getTimerCount()).toBe(0)
})

test('is not misled by a page that is loaded again, or put away', async () => {
  for (const leave of [
    () => window.dispatchEvent(new Event('pagehide')),
    putAway,
  ]) {
    for (let i = 0; i < 3; i++) {
      const app = await start()
      app.heavy('toBoard', () => true)
      leave()
    }
    expect((await start()).isStill).toBe(false)
  }
})

test('does not take a turn that was put away for one that went well', async () => {
  const app = await endIn('toBoard')
  app.heavy('toBoard', () => true)
  putAway()
  vi.advanceTimersByTime(3000)
  // In the background nothing begins either.
  goWell(app, 'toBoard')
  expect((await endIn('toBoard')).isStill).toBe(true)
})

test('stays like that for the session, and tells of it once', async () => {
  await endIn('toBoard', 2)
  const again = await start()
  expect([again.isStill, again.oneTooMany]).toEqual([true, undefined])
})

test('gives it another try when it is opened anew, and only one', async () => {
  await endIn('opens', 2)
  const app = await openAnew()
  expect(app.isStill).toBe(false)
  const once = await endIn('opens')
  expect([once.isStill, once.oneTooMany]).toEqual([true, 'opens'])
  goWell(await openAnew(), 'opens')
  expect((await endIn('opens')).isStill).toBe(false)
})

test('does without a place to keep it', async () => {
  vi.stubGlobal('localStorage', broken)
  vi.stubGlobal('sessionStorage', broken)
  const app = await endIn('toBoard', 3)
  goWell(app, 'toBoard')
  expect([app.isStill, app.oneTooMany]).toEqual([false, undefined])
})

test('starts with whatever is written there', async () => {
  for (const odd of ['null', '7', '"toBoard"', '[1]', '{', '{"now":7}']) {
    localStorage.setItem('og:heavy-ends', odd)
    sessionStorage.setItem('og:heavy-left-out', odd)
    expect((await start()).isStill).toBe(false)
  }
})

function ends() {
  const { since, ...rest } = JSON.parse(localStorage.getItem('og:heavy-ends')!)
  expect(since === undefined).toBe(rest.now === undefined)
  return rest
}
