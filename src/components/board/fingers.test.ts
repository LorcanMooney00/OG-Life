import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { lookOver } from './lookOver'
import type { Mover } from './mover'

type Spots = Record<number, [x: number, y: number]>

/** How far the board was moved, how much larger it is, and whether anyone has it. */
class Hung {
  at = [0, 0]
  zoom = 1
  scale = 1
  isHeld = false
  isGliding = false
  isSmall = false
  isAtTop = false
  /** How often it was let go of, and how fast it was the last time. */
  left = 0
  speed?: number[]
  hold() {
    this.isHeld = true
    this.speed = undefined
  }
  drag([x, y]: number[]) {
    if (this.isHeld) this.at = [this.at[0] + x, this.at[1] + y]
  }
  pinch(by: number) {
    if (this.isHeld) this.zoom *= by
  }
  letGo(speed: number[]) {
    this.isHeld = false
    this.speed = speed
    this.left++
  }
}
let hung: Hung
let page: EventTarget & { visualViewport: { scale: number } }
let board: EventTarget
/** What each finger came down on, and where it is by now. */
let under: Record<number, EventTarget>
let down: Spots
/** Something on the board, or else beside it or on a slip, that hears when a finger is
 * taken from it. */
const lost = vi.fn()
const beside = new Set<unknown>()
const thing = (where: 'board' | 'beside' | 'slip' = 'board') => {
  const closest = () => (where === 'slip' ? {} : null)
  const one = Object.assign(new EventTarget(), { closest })
  if (where === 'beside') beside.add(one)
  one.addEventListener('pointercancel', lost)
  return one
}
let first: string | undefined
let now = 0

const tell = (
  on: EventTarget[],
  type: string,
  more: object,
  target?: EventTarget,
) => {
  const event = Object.assign(new Event(type, { cancelable: true }), more)
  Object.defineProperty(event, 'timeStamp', { value: now })
  if (target) Object.defineProperty(event, 'target', { value: target })
  for (const one of on) one.dispatchEvent(event)
  return event
}
const point = (type: string, id: string, [x, y]: number[]) => {
  const target = under[+id]
  const more = {
    ...{ clientX: x, clientY: y, button: 0, buttons: 1, detail: 1 },
    ...{ pointerId: +id, pointerType: 'touch', width: 20, pressure: 0.5 },
    isPrimary: id === first,
  }
  return tell(beside.has(target) ? [page] : [page, board], type, more, target)
}
const touchOf = (id: string, [clientX, clientY]: number[]) => ({
  ...{ identifier: +id, target: under[+id], clientX, clientY },
})

/** Has the fingers there from now on, `ms` later, and gives the touches that were told.
 * As on a phone each pointer comes first, and then the touches, once for each thing that
 * is under one. Only what comes down is told to the page, as a row may have left it
 * before the finger does. */
function set(to: Spots, ms = 16, ends: 'end' | 'cancel' = 'end') {
  now += ms
  const was = down
  const told: Event[] = []
  const touch = (type: string, id: string, spot: number[]) => {
    const target = under[+id]
    const on = type === 'touchstart' ? page : target
    const touches = Object.entries(down).map((one) => touchOf(...one))
    const changedTouches = [touchOf(id, spot)]
    told.push(tell([on], type, { touches, changedTouches }, target))
  }
  const gone = Object.keys(was).filter((id) => !(id in to))
  const come = Object.keys(to).filter((id) => !(id in was))
  const moved = Object.keys(to).filter(
    (id) => id in was && String(was[+id]) !== String(to[+id]),
  )
  down = { ...was }
  for (const id of moved) down[+id] = to[+id]
  for (const id of moved) point('pointermove', id, to[+id])
  for (const id of moved) touch('touchmove', id, to[+id])
  for (const id of gone) delete down[+id]
  const left = ends === 'end' ? 'pointerup' : 'pointercancel'
  for (const id of gone) point(left, id, was[+id])
  for (const id of gone) touch('touch' + ends, id, was[+id])
  for (const id of come) {
    if (!Object.keys(down).length) first = id
    down[+id] = to[+id]
    under[+id] ??= thing()
    point('pointerdown', id, to[+id])
    touch('touchstart', id, to[+id])
  }
  return told
}
/** All of them go that far, in ten steps. */
const go = (by: Spots, ms = 160) => {
  const from = down
  for (let n = 1; n <= 10; n++) {
    const next = Object.entries(from).map(([id, [x, y]]) => {
      const [across, along] = by[+id] ?? [0, 0]
      return [id, [x + (across * n) / 10, y + (along * n) / 10]]
    })
    set(Object.fromEntries(next), ms / 10)
  }
}
/** Two fingers that are as far apart as that, and one of them alone. */
const two: Spots = { 1: [120, 500], 2: [280, 300] }
const only = (id: number) => ({ [id]: down[id] })
const click = () => tell([page], 'click', { detail: 1 }).defaultPrevented

let stop: () => void
beforeEach(() => {
  vi.useFakeTimers()
  const visualViewport = { scale: 1 }
  page = Object.assign(new EventTarget(), { visualViewport })
  vi.stubGlobal('window', page)
  vi.stubGlobal('PointerEvent', Event)
  vi.stubGlobal('innerWidth', 390)
  board = Object.assign(new EventTarget(), {
    ...{ closest: () => null, dataset: {}, toggleAttribute: () => false },
    contains: (one: unknown) => !beside.has(one),
  })
  hung = new Hung()
  lost.mockClear()
  under = {}
  down = {}
  first = undefined
  now += 5_000
  stop = lookOver(board as HTMLElement, hung as unknown as Mover)
})
afterEach(() => {
  stop()
  vi.runAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('makes the board larger and smaller with two fingers, and moves it with them', () => {
  set(two)
  go({ 1: [-40, 50], 2: [40, -50] })
  // Half as far apart again, but for what it took to be sure.
  expect(hung.zoom).toBeGreaterThan(1.4)
  expect(hung.zoom).toBeLessThan(1.5)
  expect(hung.at).toEqual([expect.closeTo(0), expect.closeTo(0)])
  const { zoom } = hung
  go({ 1: [30, 60], 2: [30, 60] })
  expect(hung.zoom).toBeCloseTo(zoom, 1)
  expect(hung.at).toEqual([expect.closeTo(-30), expect.closeTo(-60)])
})
it('stays where it is, and that large, however one finger leaves after the other', () => {
  for (const late of [0, 5, 40, 90]) {
    set(two)
    go({ 1: [40, -50], 2: [-40, 50] })
    const { at, zoom } = hung
    if (late) {
      set(only(2))
      go({ 2: [-late / 2, late / 2] }, late)
    }
    set({})
    expect(hung).toMatchObject({ at, zoom, isHeld: false, speed: [0, 0] })
  }
})
it('goes on when a second finger comes in the middle, without letting go or a jump', () => {
  set({ 1: [300, 500] })
  go({ 1: [-100, 0] })
  const { at } = hung
  expect(at[0]).toBeGreaterThan(80)
  set({ ...down, 2: [320, 300] })
  expect(hung).toMatchObject({ at, zoom: 1, isHeld: true, left: 0 })
  go({ 1: [-20, 0], 2: [-20, 0] })
  expect(hung.at[0]).toBeCloseTo(at[0] + 20)
})
it('goes on with the finger that is left, whichever it is, without a jump', () => {
  for (const id of [1, 2]) {
    set(two)
    go({ 1: [40, -50], 2: [-40, 50] })
    const { at, zoom } = hung
    set(only(id))
    set(down, 200)
    go({ [id]: [-60, 0] })
    set(down, 200)
    expect(hung.at[0]).toBeGreaterThan(at[0] + 40)
    expect(hung.at[0]).toBeLessThanOrEqual(at[0] + 60)
    expect(hung).toMatchObject({ zoom, isHeld: true })
    // One that swipes takes the board along, as ever.
    go({ [id]: [-100, 0] }, 80)
    set({}, 8)
    expect(hung.speed![0]).toBeGreaterThan(0.8)
  }
})
it('does not heed a third finger', () => {
  set(two)
  go({ 1: [20, -25], 2: [-20, 25] })
  const { at, zoom } = hung
  set({ ...down, 3: [200, 700] })
  go({ 3: [100, -300] })
  expect(hung).toMatchObject({ at, zoom })
  // Not even when it is the last one.
  set({ 3: down[3] })
  go({ 3: [-100, 300] })
  expect(hung).toMatchObject({ at, zoom, isHeld: false })
})
it('lets a thumb rest at the side of the phone', () => {
  set({ 1: [8, 600] })
  set({ ...down, 2: [300, 400] }, 500)
  go({ 2: [-100, 0] })
  expect(hung.at[0]).toBeGreaterThan(80)
  expect(hung.zoom).toBe(1)
  // Once it goes anywhere, it counts.
  go({ 1: [60, -60] })
  expect(hung.zoom).toBeLessThan(0.95)
})
it('is not disturbed by a thumb that comes to rest there', () => {
  set({ 1: [300, 400] })
  go({ 1: [-50, 0] })
  const { at } = hung
  const [resting] = set({ ...down, 2: [384, 600] }, 400)
  // The browser does nothing of its own with the two either.
  expect(resting.defaultPrevented).toBe(true)
  go({ 1: [-50, 0] })
  expect(hung.at[0]).toBeCloseTo(at[0] + 50)
  expect(hung.zoom).toBe(1)
  set(only(2))
  expect(hung.isHeld).toBe(false)
})
it('counts a finger at the side that comes together with the other', () => {
  set({ 1: [12, 600] })
  set({ ...down, 2: [380, 200] }, 90)
  go({ 1: [80, -90], 2: [-80, 90] })
  expect(hung.zoom).toBeLessThan(0.7)
})
it('never stays held when something is lost', () => {
  const pinch = () => {
    set(two)
    go({ 1: [40, -50], 2: [-40, 50] })
    expect(hung.isHeld).toBe(true)
  }
  pinch()
  set({}, 16, 'cancel')
  expect(hung).toMatchObject({ isHeld: false, speed: [0, 0] })
  for (const type of ['blur', 'visibilitychange']) {
    pinch()
    tell([page], type, {})
    expect(hung).toMatchObject({ isHeld: false, speed: [0, 0] })
    set({})
  }
  // The last one that has left is still counted.
  pinch()
  set(only(1))
  const [touches, changedTouches] = [1, 2].map(() => [touchOf('1', down[1])])
  tell([under[1]], 'touchend', { touches, changedTouches })
  expect(hung).toMatchObject({ isHeld: false, speed: [0, 0] })
  down = {}
  // Something else was told that they have left than what they came down on.
  pinch()
  down = {}
  tell([page], 'touchend', { touches: [], changedTouches: [] })
  expect(hung).toMatchObject({ isHeld: false, speed: [0, 0] })
  // Nobody told that they have left. The next finger moves the board as ever.
  pinch()
  down = {}
  const { at, zoom } = hung
  set({ 3: [300, 400] })
  expect(hung.isHeld).toBe(false)
  go({ 3: [-100, 0] })
  expect(hung.at[0]).toBeGreaterThan(at[0] + 80)
  expect(hung.zoom).toBe(zoom)
})
it('does not take a new finger for one that has left with the same number', () => {
  set(two)
  go({ 1: [40, -50], 2: [-40, 50] })
  const { at, zoom } = hung
  down = only(1)
  set({ ...down, 2: [30, 100] })
  go({ 1: [1, 0], 2: [1, 0] })
  expect(hung.zoom).toBe(zoom)
  expect(hung.at[0]).toBeCloseTo(at[0] - 1)
})
it('moves the board only once, whichever a phone tells of first', () => {
  set(two)
  // The pointer of the first one comes after its touch.
  point('pointerdown', '1', two[1])
  go({ 1: [-60, 0], 2: [-60, 0] })
  expect(hung.at[0]).toBeCloseTo(60)
  set({})
  expect(hung.isHeld).toBe(false)
})
it('leaves nothing to the browser but the first touch, which may be a tap', () => {
  const [one] = set({ 1: two[1] })
  const [other] = set(two)
  expect(one.defaultPrevented).toBe(false)
  expect(other.defaultPrevented).toBe(true)
  const moves = set({ 1: [121, 500], 2: [281, 300] })
  expect(moves.every((e) => e.defaultPrevented)).toBe(true)
})
it('presses nothing, not with the last finger either', () => {
  set(two)
  set(only(2), 300)
  set({}, 300)
  expect(click()).toBe(true)
  vi.runAllTimers()
  expect(click()).toBe(false)
  // Nor does it get in the way of the next tap.
  set(two)
  set({}, 300)
  set({ 1: [200, 200] })
  set({})
  expect(click()).toBe(false)
})
it('lets them make the page small again, if that was made larger elsewhere', () => {
  set({ 1: two[1] })
  go({ 1: [-50, 0] })
  const { at } = hung
  page.visualViewport.scale = 1.5
  const [other] = set({ ...down, 2: two[2] })
  expect(other.defaultPrevented).toBe(false)
  expect(hung).toMatchObject({ isHeld: false, speed: [0, 0] })
  go({ 1: [40, -50], 2: [-40, 50] })
  expect(hung).toMatchObject({ at, zoom: 1 })
  set({})
  // From the next time on they have the board.
  page.visualViewport.scale = 1
  set(two)
  go({ 1: [40, -50], 2: [-40, 50] })
  expect(hung.zoom).toBeLessThan(0.6)
})
it('leaves a slip on top of the board alone', () => {
  under = { 1: thing('slip'), 2: thing('slip') }
  set(two)
  go({ 1: [40, -50], 2: [-40, 50] })
  expect(hung).toMatchObject({ at: [0, 0], zoom: 1, isHeld: false })
  set({})
  // Nor does one on a slip count together with one on the tab or on the board.
  for (const where of ['beside', 'board'] as const) {
    under = { 1: thing(where), 2: thing('slip') }
    set(two)
    go({ 2: [-40, 50] })
    expect(hung).toMatchObject({ at: [0, 0], zoom: 1 })
    set({})
  }
  expect(lost).not.toHaveBeenCalled()
})
/** A thumb on the tab at the foot of the phone or on a button beside it, and a finger on
 * the board. */
const low: Spots = { 1: [195, 790], 2: [300, 420] }
it('counts a thumb on the tab or a button beside it, whichever of them comes first', () => {
  for (const [first, then] of [
    [1, 2],
    [2, 1],
  ]) {
    Object.assign(hung, { at: [0, 0], zoom: 1 })
    under = { 1: thing('beside'), 2: thing() }
    set({ [first]: low[first] })
    expect(lost).not.toHaveBeenCalled()
    const [other] = set({ ...down, [then]: low[then] }, 90)
    // The bookcase doesn't open, and nothing else is pressed there either.
    expect(lost).toHaveBeenCalledOnce()
    expect(other.defaultPrevented).toBe(true)
    go({ 1: [0, -60], 2: [-40, 120] })
    expect(hung.zoom).toBeLessThan(0.65)
    // Whichever of them is left goes on moving the board.
    const { at, zoom } = hung
    set(only(first))
    set(down, 200)
    go({ [first]: [-60, 0] })
    expect(hung.at[0]).toBeGreaterThan(at[0] + 40)
    expect(hung.zoom).toBe(zoom)
    set({}, 200)
    expect(click()).toBe(true)
    expect(hung.isHeld).toBe(false)
    lost.mockClear()
    vi.runAllTimers()
  }
})
it('leaves a finger alone on the tab, and two that are both beside the board', () => {
  hung.isGliding = true
  under = { 1: thing('beside'), 2: thing('beside') }
  const [one] = set({ 1: low[1] })
  go({ 1: [0, -40] })
  set({}, 300)
  const [first, second] = set({ 1: low[1], 2: [360, 800] })
  go({ 1: [0, -40] })
  set({})
  for (const { defaultPrevented } of [one, first, second])
    expect(defaultPrevented).toBe(false)
  expect(lost).not.toHaveBeenCalled()
  expect(click()).toBe(false)
  expect(hung).toMatchObject({ isGliding: true, isHeld: false, left: 0 })
})
