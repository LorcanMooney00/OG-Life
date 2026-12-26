import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isByHand } from './dropPress'
import { glide } from './glide'

vi.mock('../../lib/bookAnimation', () => ({ animateBooks: () => true }))

const finger = { pointerType: 'touch', width: 20, pressure: 0.5 }

/** A board that glides from 0 to 400, and only gets there when it is told to. */
class Board extends EventTarget {
  scrollLeft = 0
  scrollTop = 0
  go = (behavior: ScrollBehavior) => {
    this.scrollLeft = behavior === 'instant' ? 400 : 200
  }
}
let page: EventTarget
let board: Board

const send = (to: EventTarget, type: string, more = {}) => {
  const event = Object.assign(new Event(type, { cancelable: true }), more)
  to.dispatchEvent(event)
  return event
}
/** Whether it is still pressed after that. */
const press = (by: object = finger) => {
  send(page, 'pointerdown', by)
  send(board, 'pointerdown', by)
  send(page, 'pointerup', by)
  return !send(page, 'click', { detail: 1 }).defaultPrevented
}

beforeEach(() => {
  vi.useFakeTimers()
  page = new EventTarget()
  board = new Board()
  vi.stubGlobal('window', page)
  vi.stubGlobal('requestAnimationFrame', (then: () => void) => setTimeout(then))
  glide(board as unknown as HTMLElement, board.go)
})
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('arrives at once when it is pressed on the way, and presses nothing', () => {
  expect(press()).toBe(false)
  expect(board.scrollLeft).toBe(400)
})

it('counts the very next press', () => {
  press()
  expect(press()).toBe(true)
})

it('counts a press once it has arrived', () => {
  board.go('instant')
  expect(press()).toBe(true)
})

it('lets a keyboard and a screen reader press on the way', () => {
  send(board, 'pointerdown', finger)
  expect(send(page, 'click', { detail: 0 }).defaultPrevented).toBe(false)
  glide(board as unknown as HTMLElement, board.go)
  expect(press({ pointerType: 'mouse', width: 1, pressure: 0 })).toBe(true)
})

it('is over when it has stood still, or the reader moves it', () => {
  vi.advanceTimersByTime(600)
  expect(press()).toBe(true)
  glide(board as unknown as HTMLElement, board.go)
  send(page, 'wheel')
  expect(press()).toBe(true)
  expect(board.scrollLeft).toBe(200)
})

it('knows a hand from a screen reader', () => {
  const by = (pointerType: string, width: number, pressure: number) =>
    isByHand({ pointerType, width, pressure })
  expect(by('mouse', 1, 0.5)).toBe(true)
  // An iPhone without a sense of pressure, and an Android without one of size.
  expect(by('touch', 40, 0)).toBe(true)
  expect(by('touch', 0, 1)).toBe(true)
  // VoiceOver and TalkBack.
  expect(by('touch', 0, 0)).toBe(false)
  expect(by('mouse', 1, 0)).toBe(false)
})
