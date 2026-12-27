import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { goToBookcase, isOnBookcase } from './bookcase'
import { lookOver } from './lookOver'
import type { Mover } from './mover'

vi.mock('./bookcase', () => ({ isOnBookcase: vi.fn(), goToBookcase: vi.fn() }))

/** The part of a mover that a tap needs. */
class Hung {
  zoom = 0.4
  isGliding = false
  isAtTop = false
  come = vi.fn(() => void (this.isGliding = true))
  hold = vi.fn(() => void (this.isGliding = false))
  letGo = vi.fn()
  get isSmall() {
    return this.zoom < 0.6
  }
}
const finger = { pointerType: 'touch', width: 20, pressure: 0.5 }
const reader = { pointerType: 'touch', width: 0, pressure: 0 }
const mouse = { pointerType: 'mouse', width: 1, pressure: 0.5 }
const blur = vi.fn()

let hung: Hung
let page: EventTarget
let board: EventTarget
let slip: object | null = null
/** What the board is marked with. */
let says: Set<string>
let now = 0

/** The page hears of it first, and what is on the board last, unless somebody stops it. */
const send = (type: string, more: object) => {
  const event = Object.assign(new Event(type, { cancelable: true }), {
    ...{ button: 0, buttons: 1, isPrimary: true, pointerId: 1, detail: 1 },
    ...{ clientX: 100, clientY: 200, ...more },
  })
  Object.defineProperty(event, 'timeStamp', { value: now })
  const stop = vi.spyOn(event, 'stopPropagation')
  for (const on of [page, board]) {
    on.dispatchEvent(event)
    if (stop.mock.calls.length) break
  }
  return event
}
/** Taps, and says whether that presses what is there, and gives the pen to a field. */
const tap = (by: object = finger, more: object = {}, later = more) => {
  send('pointerdown', { ...by, ...more })
  now += 50
  send('pointerup', { ...by, ...later })
  const all = ['mousedown', 'click'].map((type) =>
    send(type, { ...by, ...later }),
  )
  return all.map((e) => !e.defaultPrevented)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', (page = new EventTarget()))
  vi.stubGlobal('document', { activeElement: { blur } })
  vi.stubGlobal('PointerEvent', Event)
  slip = null
  says = new Set()
  board = Object.assign(new EventTarget(), {
    closest: (names: string) => (names === 'dialog' ? slip : null),
    dataset: {},
    toggleAttribute: (name: string, isOn: boolean) =>
      isOn ? says.add(name) : says.delete(name),
  })
  hung = new Hung()
  blur.mockClear()
  vi.mocked(isOnBookcase).mockReset().mockReturnValue(false)
  vi.mocked(goToBookcase).mockReset()
  now += 5_000
  lookOver(board as HTMLElement, hung as unknown as Mover)
})
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('walks up to where a small board is tapped or clicked, and presses nothing', () => {
  expect(tap()).toEqual([false, false])
  expect(hung.come).toHaveBeenCalledExactlyOnceWith([100, 200])
  // Whoever was writing isn't any more, as after any tap beside the line.
  expect(blur).toHaveBeenCalledTimes(1)
  now += 5_000
  hung.isGliding = false
  expect(tap(mouse)).toEqual([false, false])
  expect(hung.come).toHaveBeenCalledTimes(2)
})
it('presses at any other size, and what a key or a screen reader is on at this one', () => {
  expect(tap(reader)).toEqual([true, true])
  expect(send('click', { detail: 0 }).defaultPrevented).toBe(false)
  hung.zoom = 0.7
  expect(tap()).toEqual([true, true])
  expect(hung.come).not.toHaveBeenCalled()
})
it('takes a double tap for one, however slow, also once the board is there', () => {
  for (const ms of [90, 300, 450]) {
    Object.assign(hung, { zoom: 0.4, isGliding: false })
    tap()
    now += ms
    hung.zoom = 1
    hung.isGliding = ms < 400
    expect(tap(finger, { clientX: 110 })).toEqual([false, false])
    expect(hung.come).toHaveBeenCalledTimes(1)
    expect(hung.hold).not.toHaveBeenCalled()
    hung.come.mockClear()
    now += 5_000
    vi.runAllTimers()
  }
  expect(tap()).toEqual([true, true])
})
it('presses something else right after it has come, but nothing on the way', () => {
  tap()
  now += 100
  expect(tap(finger, { clientX: 300 })).toEqual([false, false])
  expect(hung.hold).not.toHaveBeenCalled()
  now += 400
  vi.runAllTimers()
  Object.assign(hung, { zoom: 1, isGliding: false })
  expect(tap(finger, { clientX: 300 })).toEqual([true, true])
})
it('does not walk up after the board was moved, or for another button', () => {
  send('pointerdown', finger)
  send('pointermove', { ...finger, clientX: 140 })
  send('pointerup', { ...finger, clientX: 140 })
  send('click', { ...finger, clientX: 140 })
  now += 5_000
  send('pointerdown', { ...mouse, button: 2 })
  expect(send('mousedown', { ...mouse, button: 2 }).defaultPrevented).toBe(
    false,
  )
  expect(hung.come).not.toHaveBeenCalled()
})
it('leaves a slip on top of the board alone', () => {
  slip = {}
  expect(tap()).toEqual([true, true])
  expect(hung.come).not.toHaveBeenCalled()
})
it('goes to the bookcase that is beside the board, at any size', () => {
  vi.mocked(isOnBookcase).mockReturnValue(true)
  for (const zoom of [0.4, 0.8]) {
    hung.zoom = zoom
    // Another place each time, or it would be a double tap.
    expect(tap(finger, { clientX: 100 * zoom })).toEqual([false, false])
    now += 5_000
    vi.runAllTimers()
  }
  expect(goToBookcase).toHaveBeenCalledTimes(2)
  expect(hung.come).not.toHaveBeenCalled()
  slip = {}
  expect(tap(finger, { clientX: 300 })).toEqual([true, true])
  expect(goToBookcase).toHaveBeenCalledTimes(2)
})
it('goes where the press began, for a hand that trembles beside the bookcase', () => {
  hung.zoom = 0.8
  vi.mocked(isOnBookcase).mockImplementation((_, [x]) => x < 60)
  expect(tap(mouse, { clientX: 59 }, { clientX: 61 })).toEqual([false, false])
  expect(goToBookcase).toHaveBeenCalledOnce()
  // Another place, or it would be a double tap.
  const [beside, on] = [61, 59].map((clientX) => ({ clientX, clientY: 300 }))
  expect(tap(mouse, beside, on)).toEqual([true, true])
  expect(goToBookcase).toHaveBeenCalledOnce()
  expect(hung.come).not.toHaveBeenCalled()
})
it('shows under the mouse what a click does there', () => {
  send('pointermove', { ...mouse, buttons: 0 })
  expect(says.has('data-small')).toBe(true)
  hung.zoom = 1
  vi.mocked(isOnBookcase).mockReturnValue(true)
  send('pointermove', { ...mouse, buttons: 0 })
  expect([...says]).toEqual(['data-bookcase'])
})
