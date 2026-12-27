import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { watchHands } from './hands'

const line = { matches: () => true }
const view = { contains: (el: unknown) => el === line }
let hands: ReturnType<typeof watchHands>

beforeEach(() => {
  vi.useFakeTimers()
  const documentElement = { clientWidth: 1470, clientHeight: 830 }
  const page = { hidden: false, activeElement: null, documentElement }
  vi.stubGlobal('document', Object.assign(new EventTarget(), page))
  vi.stubGlobal('window', new EventTarget())
  hands = watchHands(view as unknown as HTMLElement)
})
afterEach(() => {
  hands.stop()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const after = (ms: number) => {
  vi.advanceTimersByTime(ms)
  return hands.mood()
}
const touch = (type = 'pointerdown') => {
  window.dispatchEvent(new Event(type))
  return hands.mood()
}
const write = (isWriting: boolean) =>
  Object.assign(document, { activeElement: isWriting ? line : null })
const resize = (clientWidth: number, clientHeight: number) => {
  Object.assign(document.documentElement, { clientWidth, clientHeight })
  return hands.mood()
}
/** Looks at something else for so long. */
const leave = (ms: number) => {
  for (const hidden of [true, false]) {
    Object.assign(document, { hidden })
    document.dispatchEvent(new Event('visibilitychange'))
    if (hidden) vi.advanceTimersByTime(ms)
  }
  return hands.mood()
}

it('has everything stay from the first touch, however long that is ago', () => {
  // A mouse also moves while the newest things are still coming.
  expect(touch('pointermove')).toBe('opening')
  expect(touch()).toBe('busy')
  expect(after(120_000)).toBe('busy')
})
it('has it stay as well for whoever only looks', () => {
  expect(after(2_900)).toBe('opening')
  expect(after(200)).toBe('busy')
})
it('has it as they left it, unless they were away for so long that they open it again', () => {
  touch()
  expect(leave(120_000)).toBe('busy')
  expect(leave(360_000)).toBe('opening')
  expect(after(3_100)).toBe('busy')
  // Or nobody has been there all the time, as with a tablet on the wall.
  expect(after(360_000)).toBe('opening')
  expect(touch('wheel')).toBe('busy')
})
it('moves nothing away from under the pen', () => {
  write(true)
  expect(hands.mood()).toBe('busy')
  expect(after(360_000)).toBe('busy')
})
it('has it arranged for another window, once the pen is away', () => {
  touch()
  expect(resize(1470, 600)).toBe('opening')
  expect(touch()).toBe('busy')
  write(true)
  expect(resize(1200, 600)).toBe('busy')
  after(10_000)
  write(false)
  expect(hands.mood()).toBe('opening')
  expect(after(3_100)).toBe('busy')
})
it('takes no notice of the keyboard of a phone, which takes some of the height', () => {
  resize(393, 852)
  touch()
  expect(resize(393, 512)).toBe('busy')
  expect(resize(852, 393)).toBe('opening')
})
