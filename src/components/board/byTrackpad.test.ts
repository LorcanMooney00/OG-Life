import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { byTrackpad } from './byTrackpad'
import type { Mover } from './mover'

const enlarge = vi.fn()
let page: EventTarget & { visualViewport: { scale: number } }
/** All that is around the board as well: its head and the tab. */
let frame: EventTarget
let now = 0
let isOnSlip = false
let stop: () => void

const send = (on: EventTarget, type: string, more: object) => {
  const event = Object.assign(new Event(type, { cancelable: true }), more)
  Object.defineProperty(event, 'timeStamp', { value: (now += 16) })
  const closest = (slip: string) => (isOnSlip && slip === 'dialog') || null
  Object.defineProperty(event, 'target', { value: { closest } })
  on.dispatchEvent(event)
  return event.defaultPrevented
}
/** Turns a wheel with Ctrl, or pinches a trackpad, and says whether the board has it. */
const turn = (deltaY: number, more: object = {}) =>
  send(frame, 'wheel', {
    ...{ deltaX: 0, deltaY, deltaMode: 0, clientX: 300, clientY: 200 },
    // A trackpad counts three times in this.
    ...{ wheelDeltaY: -3 * deltaY, ctrlKey: true, ...more },
  })
/** A click of a wheel, as most browsers count it. */
const click = (deltaY: number, more: object = {}) =>
  turn(deltaY, { wheelDeltaY: deltaY * -1.2, ...more })
const spread = (type: string, scale: number) =>
  send(frame, type, { scale, clientX: 300, clientY: 200 })
const sizes = () => enlarge.mock.calls.map(([by]) => by)
const slowly = () => enlarge.mock.calls.map(([, , slowly]) => slowly)

beforeEach(() => {
  enlarge.mockClear()
  now += 1000
  isOnSlip = false
  const visualViewport = { scale: 1 }
  page = Object.assign(new EventTarget(), { visualViewport })
  vi.stubGlobal('window', page)
  vi.stubGlobal('devicePixelRatio', 2)
  frame = new EventTarget()
  const view = { closest: () => frame } as unknown as HTMLElement
  stop = byTrackpad(view, { enlarge } as unknown as Mover)
})
afterEach(() => {
  stop()
  vi.unstubAllGlobals()
})

it('gets as large around the pointer as the fingers on a trackpad go apart', () => {
  // Twice as far apart, as Chrome tells it.
  for (let i = 0; i < 10; i++) expect(turn(-10 * Math.log(2))).toBe(true)
  expect(sizes().reduce((a, b) => a * b)).toBeCloseTo(2)
  expect(enlarge).toHaveBeenLastCalledWith(expect.anything(), [300, 200], 0)
})
it('goes in calm steps with a wheel, whatever a browser says that it turned', () => {
  send(page, 'keydown', { ctrlKey: true })
  click(100)
  click(-120)
  click(-2400)
  click(3, { deltaMode: 1 })
  now += 500
  // The first click on a Mac.
  click(-4.000244140625)
  const [smaller, larger, far, lines, mac] = sizes()
  expect(smaller).toBeCloseTo(0.867, 2)
  expect(larger).toBeCloseTo(1.154, 2)
  expect(far).toBe(larger)
  expect(lines).toBe(smaller)
  expect(mac).toBeCloseTo(1.059, 2)
  expect(slowly().every((ms) => ms > 0)).toBe(true)
})
it('goes as far with each click on a Mac, however soon the next one comes', () => {
  send(page, 'keydown', { ctrlKey: true })
  for (let i = 0; i < 3; i++) click(-4.000244140625, { wheelDeltaY: 120 })
  for (const by of sizes()) expect(by).toBeCloseTo(1.059, 2)
  // Some wheels tell of each eighth of a click.
  enlarge.mockClear()
  now += 500
  for (let i = 0; i < 9; i++) click(-12.5, { wheelDeltaY: 15 })
  for (const by of sizes().slice(1)) expect(by).toBeCloseTo(1.018, 2)
})
it('knows a wheel from a trackpad while the key is held, and without having heard of it', () => {
  turn(12)
  send(page, 'keydown', { ctrlKey: true })
  turn(12)
  send(page, 'keyup', { ctrlKey: false })
  turn(12)
  click(100)
  send(page, 'pointermove', { ctrlKey: true })
  turn(12)
  send(page, 'blur', {})
  turn(12)
  expect(slowly().map(Boolean)).toEqual([false, true, false, true, true, false])
})
it('leaves the wheel alone without Ctrl, with Cmd, and on a slip', () => {
  expect(turn(12, { ctrlKey: false })).toBe(false)
  expect(turn(12, { metaKey: true })).toBe(false)
  isOnSlip = true
  expect(turn(12)).toBe(false)
  expect(spread('gesturestart', 1)).toBe(false)
  expect(enlarge).not.toHaveBeenCalled()
})
it('lets the browser make the page small again, all the way', () => {
  page.visualViewport.scale = 1.4
  expect(turn(12)).toBe(false)
  // It is as large as ever by now, but the fingers go on.
  page.visualViewport.scale = 1
  expect(turn(12)).toBe(false)
  now += 400
  expect(turn(12)).toBe(true)
  expect(enlarge).toHaveBeenCalledTimes(1)
})
it('knows how Safari tells of a trackpad, and leaves the fingers of an iPhone alone', () => {
  const pinch = () => [
    spread('gesturestart', 1),
    spread('gesturechange', 1.2),
    spread('gesturechange', 1.5),
    spread('gestureend', 1.5),
  ]
  expect(pinch()).toEqual([true, true, true, true])
  expect(sizes()).toEqual([expect.closeTo(1.2), expect.closeTo(1.25)])
  expect(slowly()).toEqual([0, 0])
  // The next one begins anew.
  pinch()
  expect(enlarge).toHaveBeenCalledTimes(4)
  send(page, 'touchstart', { touches: [{}, {}] })
  expect(pinch()).toEqual([true, true, true, true])
  expect(enlarge).toHaveBeenCalledTimes(4)
  send(page, 'touchend', { touches: [] })
  page.visualViewport.scale = 1.4
  expect(pinch()).toEqual([false, false, false, false])
  expect(enlarge).toHaveBeenCalledTimes(4)
})
