import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { keepEarly } from './keepEarly'

const scene = vi.hoisted(() => ({ busy: false }))
vi.mock('../../scene/library', () => ({ readyLibrary: () => scene }))

/** Tells of what changes a moment later, as a browser does, or as soon as it is asked. */
class Observer {
  static all: Observer[] = []
  records: object[] = []
  watched: unknown[] = []
  tell: () => void
  constructor(tell: () => void) {
    this.tell = tell
    Observer.all.push(this)
  }
  observe(what: unknown) {
    this.watched.push(what)
  }
  takeRecords() {
    return this.records.splice(0)
  }
  disconnect() {
    this.watched = []
  }
}
const [head, surface, stage] = ['head', 'surface', 'stage']
let drawn = 'board'
/** Something about that has changed, which nobody has been told of yet. */
const touch = (what: string) => {
  const told = Observer.all.filter(({ watched }) => watched.includes(what))
  for (const { records } of told) records.push({})
  return () => told.forEach((one) => one.takeRecords().length && one.tell())
}
const turnTo = (where: string) => {
  drawn = where
  touch(stage)()
}

const view = {
  querySelector: () => ({ children: [head, surface] }),
  closest: (what: string) =>
    what === '.book-stage' ? stage : drawn === 'board' ? null : {},
} as unknown as HTMLElement
const keep = vi.fn(() => true)
let page: EventTarget

beforeEach(() => {
  vi.useFakeTimers()
  page = Object.assign(new EventTarget(), {
    setTimeout: (done: () => void, ms: number) => setTimeout(done, ms),
  })
  vi.stubGlobal('window', page)
  vi.stubGlobal('MutationObserver', Observer)
  Observer.all = []
  scene.busy = false
  drawn = 'board'
  keep.mockReset().mockReturnValue(true)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** In front of the shelf, once nothing moves any more. */
function atRest() {
  const kept = keepEarly(view, keep)
  turnTo('books')
  vi.advanceTimersByTime(1000)
  return kept
}

it('has it done before anybody taps on a book, and not once more then', () => {
  const kept = atRest()
  expect(keep).toHaveBeenCalledTimes(1)
  kept.stop()
  expect(keep).toHaveBeenCalledTimes(1)
})

it('waits for as long as anything moves', () => {
  scene.busy = true
  const kept = atRest()
  expect(keep).not.toHaveBeenCalled()
  scene.busy = false
  vi.advanceTimersByTime(200)
  expect(keep).toHaveBeenCalledTimes(1)
  kept.stop()
})

it('does it at the tap for whoever is faster than that', () => {
  const kept = keepEarly(view, keep)
  turnTo('between')
  vi.advanceTimersByTime(100)
  kept.stop()
  expect(keep).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(1000)
  expect(keep).toHaveBeenCalledTimes(1)
})

it.each([head, surface])('does it again once the %s has changed', (part) => {
  const kept = atRest()
  touch(part)()
  vi.advanceTimersByTime(200)
  expect(keep).toHaveBeenCalledTimes(2)
  // Right before the tap, so that nobody has been told of it yet.
  touch(part)
  kept.stop()
  expect(keep).toHaveBeenCalledTimes(3)
})

it('does it again on a screen of another size', () => {
  const kept = atRest()
  page.dispatchEvent(new Event('resize'))
  kept.stop()
  expect(keep).toHaveBeenCalledTimes(2)
})

it('takes nothing for granted in front of the board', () => {
  const kept = keepEarly(view, keep)
  // When the app is put away, and again when they go to another book from there.
  kept.now()
  kept.now()
  expect(keep).toHaveBeenCalledTimes(2)
  turnTo('books')
  vi.advanceTimersByTime(200)
  expect(keep).toHaveBeenCalledTimes(3)
  turnTo('board')
  vi.advanceTimersByTime(200)
  kept.stop()
  expect(keep).toHaveBeenCalledTimes(4)
})

it('tries again for as long as some of the lists are missing', () => {
  keep.mockReturnValue(false)
  const kept = atRest()
  expect(keep).toHaveBeenCalledTimes(1)
  keep.mockReturnValue(true)
  touch(surface)()
  vi.advanceTimersByTime(200)
  kept.stop()
  expect(keep).toHaveBeenCalledTimes(2)
})
