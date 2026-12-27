import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { raise } from './glide'

vi.mock('./glide', () => ({ raise: vi.fn(() => true) }))
/** What a phone tells of its keyboard, and the page with the line that has the pen. */
const { phone, page } = vi.hoisted(() => {
  const phone = new EventTarget()
  const page = Object.assign(new EventTarget(), { activeElement: {} })
  vi.stubGlobal('visualViewport', phone)
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', globalThis)
  return { phone, page }
})
const { makeRoom } = await import('./overKeyboard')

/** Something happens, and it is so long until the next thing. */
const then = (who: EventTarget, type: string, ms: number) => {
  who.dispatchEvent(new Event(type))
  vi.advanceTimersByTime(ms)
}
/** Something gets the pen: a line of the board, or anything else. */
const pen = (isLine: boolean) =>
  (page.activeElement = { matches: () => isLine })

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(raise).mockClear()
})
afterEach(() => vi.useRealTimers())

it('raises the board once the keyboard is there and the phone has pushed the page', () => {
  const line = pen(true)
  makeRoom()
  vi.advanceTimersByTime(120)
  then(phone, 'resize', 40)
  for (let i = 0; i < 20; i++) then(phone, 'scroll', 16)
  expect(raise).not.toHaveBeenCalled()
  vi.advanceTimersByTime(2000)
  expect(raise).toHaveBeenCalledExactlyOnceWith(line)
})
it('waits until the board has come to rest', () => {
  pen(true)
  vi.mocked(raise).mockReturnValueOnce(false).mockReturnValueOnce(false)
  then(phone, 'resize', 440)
  expect(raise).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(2000)
  expect(raise).toHaveBeenCalledTimes(3)
})
it('looks again when something is written, but not against a hand on the board', () => {
  pen(true)
  then(page, 'input', 2000)
  expect(raise).toHaveBeenCalledTimes(1)
  then(page, 'input', 100)
  then(page, 'pointerdown', 2000)
  expect(raise).toHaveBeenCalledTimes(1)
})
it('leaves it alone for anything but a line of the board', () => {
  pen(false)
  then(phone, 'resize', 2000)
  expect(raise).not.toHaveBeenCalled()
})
