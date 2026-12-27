import { beforeEach, expect, it, vi } from 'vitest'
import { byWheel } from './byWheel'
import type { Mover } from './mover'

const push = vi.fn()
/** How far down the board goes. */
let down = 0
let board: EventTarget
let now = 0
let isOnSlip = false

/** Turns a wheel or pushes a trackpad, and says whether the browser is left to it. */
const turn = (deltaX: number, deltaY: number, more: object = {}) => {
  const event = Object.assign(new Event('wheel', { cancelable: true }), {
    // A trackpad counts three times in these.
    ...{ wheelDeltaX: -3 * deltaX, wheelDeltaY: -3 * deltaY },
    ...{ deltaX, deltaY, deltaMode: 0, ...more },
  })
  Object.defineProperty(event, 'timeStamp', { value: (now += 16) })
  const closest = (slip: string) => (isOnSlip && slip === 'dialog') || null
  Object.defineProperty(event, 'target', { value: { closest } })
  board.dispatchEvent(event)
  return !event.defaultPrevented
}
/** A click of a wheel, as most browsers count it. */
const click = (deltaY: number, more: object = {}) =>
  turn(0, deltaY, { wheelDeltaY: deltaY * -1.2, ...more })
const gone = () => push.mock.calls.map(([way]) => way)

beforeEach(() => {
  push.mockClear()
  now += 1000
  down = 200
  isOnSlip = false
  vi.stubGlobal('devicePixelRatio', 2)
  board = Object.assign(new EventTarget(), { clientHeight: 900 })
  const mover = {
    push,
    get isTall() {
      return down > 1
    },
  }
  byWheel(board as HTMLElement, mover as unknown as Mover)
})

it('moves the board where a trackpad pushes it, and leaves nothing to the browser', () => {
  expect(turn(30, 0)).toBe(false)
  expect(turn(-12, 0)).toBe(false)
  now += 1000
  expect(turn(0, 25)).toBe(false)
  expect(gone()).toEqual([
    [30, 0],
    [-12, 0],
    [0, 25],
  ])
})
it('goes only one way for a push that is mostly that way, and else in any direction', () => {
  turn(2, 40)
  turn(3, 30)
  now += 1000
  turn(30, 40)
  expect(gone()).toEqual([
    [0, 40],
    [0, 30],
    [30, 40],
  ])
})
it('turns again in the middle of a push, once that is clear', () => {
  turn(0, 10)
  for (let i = 0; i < 8; i++) turn(20, 0)
  expect(gone().at(-1)).toEqual([20, 0])
})
it('goes sideways with a wheel that clicks where there is nothing above or below', () => {
  click(100)
  down = 0
  click(100)
  click(4.000244140625, { wheelDeltaY: -12 })
  // A trackpad can go there by itself.
  now += 1000
  turn(0, 25)
  expect(gone()).toEqual([
    [0, 100],
    [100, 0],
    [4.000244140625, 0],
    [0, 25],
  ])
})
it('knows them apart in a page that Chrome has made larger, too', () => {
  down = 0
  vi.stubGlobal('devicePixelRatio', 2.2)
  // It makes both numbers smaller then, and the older one a whole one.
  turn(0, 7 / 1.1, { wheelDeltaY: -19 })
  now += 1000
  click(4.000244140625 / 1.1, { wheelDeltaY: -109 })
  expect(gone()).toEqual([
    [0, 7 / 1.1],
    [4.000244140625 / 1.1, 0],
  ])
})
it('goes sideways while the shift key is held', () => {
  click(100, { shiftKey: true })
  expect(gone()).toEqual([[100, 0]])
})
it('knows browsers that count in lines or pages', () => {
  click(3, { deltaMode: 1 })
  click(-1, { deltaMode: 2 })
  expect(gone()).toEqual([
    [0, 99],
    [0, -900],
  ])
})
it('leaves it to the browser to make the page larger, and to move a slip', () => {
  expect(turn(0, 5, { ctrlKey: true })).toBe(true)
  expect(turn(0, 5, { metaKey: true })).toBe(true)
  isOnSlip = true
  expect(turn(0, 5)).toBe(true)
  expect(push).not.toHaveBeenCalled()
})
