import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isByHand } from '../../lib/hands/dropPress'
import { lookOver } from './lookOver'
import type { Mover } from './mover'

const finger = { pointerType: 'touch', width: 20, pressure: 0.5 }

const letGo = vi.fn()
/** The part of a mover that a hand needs. */
class Hung {
  at = [0, 0]
  scale = 1
  isGliding = false
  isHeld = false
  isSmall = false
  get isAtTop() {
    return (board as HTMLElement).scrollTop < 1
  }
  hold() {
    this.isHeld = true
    this.isGliding = false
  }
  drag([x, y]: number[]) {
    this.at = [this.at[0] + x, this.at[1] + y]
  }
  letGo = letGo
}
let page: EventTarget
let board: EventTarget
let hung: Hung

const send = (type: string, x: number, y: number, ms: number, by: object) => {
  const event = Object.assign(new Event(type, { cancelable: true }), {
    ...{ clientX: x, clientY: y, button: 0, buttons: 1, isPrimary: true },
    ...{ pointerId: 1, detail: 1, ...by },
  })
  Object.defineProperty(event, 'timeStamp', { value: ms })
  page.dispatchEvent(event)
  board.dispatchEvent(event)
  return event
}
/** Goes that far in ten steps, and says whether it still presses something then. */
const push = (across: number, down: number, by: object = finger) => {
  send('pointerdown', 200, 500, 0, by)
  for (let i = 1; i <= 10; i++)
    send(
      'pointermove',
      200 + across * i * 0.1,
      500 + down * i * 0.1,
      i * 10,
      by,
    )
  send('pointerup', 200 + across, 500 + down, 105, by)
  return !send('click', 200 + across, 500 + down, 106, by).defaultPrevented
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', (page = new EventTarget()))
  vi.stubGlobal('PointerEvent', Event)
  board = Object.assign(new EventTarget(), {
    ...{ closest: () => null, dataset: {}, scrollTop: 100 },
    toggleAttribute: () => false,
  })
  hung = new Hung()
  letGo.mockClear()
  lookOver(board as HTMLElement, hung as unknown as Mover)
})
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('moves the board along with a finger, slantwise too, and presses nothing', () => {
  expect(push(-100, -80)).toBe(false)
  const [x, y] = hung.at
  // It takes a moment to be sure.
  expect(x).toBeGreaterThan(75)
  expect(x / y).toBeCloseTo(100 / 80)
  const [speed] = letGo.mock.lastCall!
  expect(speed[0]).toBeGreaterThan(0.6)
})
it('is as fast as the hand was, also for a short swipe or a last step that is none', () => {
  const swipe = (steps: number[]) => {
    let [x, at] = [300, 0]
    send('pointerdown', x, 300, at, finger)
    for (const by of steps) {
      send('pointermove', (x -= by), 300, (at += 12), finger)
    }
    send('pointerup', x, 300, at + 4, finger)
    return letGo.mock.lastCall![0][0]
  }
  // Two pixels in each millisecond. The first step only tells that it is a swipe.
  expect(swipe([24, 24, 24, 24, 24])).toBeCloseTo(2, 0)
  expect(swipe([24, 24, 24])).toBeGreaterThan(1.6)
  // In an app Android runs ahead of the finger, and then waits for it.
  expect(swipe([24, 24, 24, 24, 24, 1])).toBeGreaterThan(1.7)
  // Someone who really stops has stopped.
  expect(swipe([24, 24, 24, 24, 24, 0, 0, 0, 0, 0, 0])).toBeLessThan(0.5)
})
it('goes straight up and down, or across, for a hand that is not quite', () => {
  push(12, -160)
  expect(hung.at[0]).toBe(0)
  hung.at = [0, 0]
  push(-160, 12)
  expect(hung.at[1]).toBe(0)
})
it('follows a hand that turns a corner, without being lifted', () => {
  send('pointerdown', 300, 300, 0, finger)
  for (let i = 1; i <= 30; i++)
    send('pointermove', 300 - i * 9, 300 + i, i * 10, finger)
  expect(hung.at[1]).toBe(0)
  const [across] = hung.at
  for (let i = 1; i <= 12; i++)
    send('pointermove', 30, 330 + i * 9, 300 + i * 10, finger)
  expect(hung.at[0]).toBe(across)
  // It took a moment to be sure of that as well.
  expect(hung.at[1]).toBeLessThan(-80)
})
it('leaves it to the page to be pulled down from the very top', () => {
  push(0, 120)
  expect(hung.at[1]).toBeLessThan(-90)
  hung.at = [0, 0]
  Object.assign(board, { scrollTop: 0 })
  push(0, 120)
  expect(hung.at[1]).toBeCloseTo(0)
})
it('knows how far down the top of a larger or smaller board is', () => {
  Object.assign(board, { scrollTop: 0, dataset: { top: '60' } })
  hung.at = [0, 60]
  push(-30, 120)
  expect(hung.at[1]).toBe(60)
  hung.at = [0, 60]
  push(0, -120)
  expect(hung.at[1]).toBeGreaterThan(150)
})
it('lets a thumb rest at the side on a line, which gets no pen for that', () => {
  const line = { style: { pointerEvents: '' } }
  const closest = (what: string) => (what.includes('textarea') ? line : null)
  Object.assign(board, { closest })
  vi.stubGlobal('innerWidth', 390)
  vi.stubGlobal('document', { activeElement: null })
  /** Whether that line can be pressed after so long, and once the finger has left. */
  const press = (x: number, ms: number, by: object = finger) => {
    send('pointerdown', x, 500, 0, by)
    vi.advanceTimersByTime(ms)
    const during = line.style.pointerEvents
    send('pointerup', x, 500, ms, by)
    const after = line.style.pointerEvents
    vi.runAllTimers()
    return [during, after, line.style.pointerEvents]
  }
  // Android gives it the pen after half a second.
  for (const x of [6, 384]) expect(press(x, 450)).toEqual(['none', '', ''])
  // A tap there is a press as anywhere, and so is a long one further in.
  expect(press(6, 200)).toEqual(['', '', ''])
  for (const x of [26, 364]) expect(press(x, 5_000)).toEqual(['', '', ''])
  const mouse = { pointerType: 'mouse', pressure: 0.5 }
  expect(press(6, 5_000, mouse)).toEqual(['', '', ''])
  // Where the pen is already, the board goes nowhere, and someone may want to paste.
  vi.stubGlobal('document', { activeElement: line })
  expect(press(6, 5_000)).toEqual(['', '', ''])
})
it('leaves a tap alone', () => {
  expect(push(2, -3)).toBe(true)
  expect(hung.isHeld).toBe(false)
  expect(letGo).not.toHaveBeenCalled()
})
it('stops one that glides, presses nothing, and leaves it there', () => {
  hung.isGliding = true
  expect(push(0, 0)).toBe(false)
  expect(letGo).toHaveBeenCalledExactlyOnceWith([0, 0])
  vi.runAllTimers()
  expect(push(0, 0)).toBe(true)
})
it('lets a screen reader press while it glides', () => {
  hung.isGliding = true
  expect(push(0, 0, { pointerType: 'mouse', width: 1, pressure: 0 })).toBe(true)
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
