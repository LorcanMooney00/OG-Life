import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { followMover, glide, placeOf, setMover } from './glide'
import { Mover } from './mover'
import type { Drawn } from './place'

/** A scroller as the browser has it: only whole pixels, and never past its end. */
class Scroller extends EventTarget {
  style = { transform: '' }
  /** What the room around it says while the scene moves it. */
  room: object | null = null
  scrollWidth = 3000
  scrollHeight = 1200
  clientWidth = 1000
  clientHeight = 900
  private left = 0
  private top = 0
  closest() {
    return this.room
  }
  /** The board and the wall right around it. */
  querySelector = () => ({
    ...{ offsetLeft: 0, offsetWidth: 2500 },
    ...{ offsetTop: 0, offsetHeight: 1200 },
  })
  get scrollLeft() {
    return this.left
  }
  set scrollLeft(to: number) {
    this.left = Math.max(0, Math.min(2000, Math.round(to)))
  }
  get scrollTop() {
    return this.top
  }
  set scrollTop(to: number) {
    this.top = Math.max(0, Math.min(300, Math.round(to)))
  }
}
const drawn: Drawn = {
  spot: { left: -20, top: 60, width: 2900, height: 700 },
  middle: 422,
  pens: { green: 1400 },
}
let view: Scroller
let mover: Mover
let frames: FrameRequestCallback[] = []
let now = 0

/** So many pictures, one after the other. */
const show = (pictures: number) => {
  for (let i = 0; i < pictures; i++) {
    now += 16
    for (const frame of frames.splice(0)) frame(now)
  }
}
/** Where one sees the writing, by what the browser was told. */
const writing = () => {
  const [x = 0, y = 0, scale = 1] = (
    view.style.transform.match(/-?[\d.]+(e-\d+)?/g) ?? []
  ).map(Number)
  return [view.scrollLeft - x / scale, view.scrollTop - y / scale]
}

beforeEach(() => {
  frames = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) =>
    frames.push(frame),
  )
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('document', { activeElement: null })
  view = new Scroller()
  mover = new Mover(view as unknown as HTMLElement)
  setMover(mover, { straight: (x) => x, drawn: () => drawn })
})
afterEach(() => {
  setMover()
  vi.unstubAllGlobals()
})

it('tells in each picture where exactly the writing is', () => {
  const told: number[][] = []
  const leave = followMover(() => {
    const { spot, scale, pens } = placeOf()!
    const [x, y] = writing()
    expect(spot.left).toBeCloseTo(-20 - x, 6)
    expect(spot.top).toBeCloseTo(60 - y, 6)
    expect(pens).toEqual({ green: 1400 })
    told.push([x, y, scale])
  })
  mover.push([300, 120], 40)
  show(60)
  expect(told.length).toBeGreaterThan(10)
  expect(told.at(-1)).toEqual([300, 120, 1])
  expect(Math.min(...told.map(([, , scale]) => scale))).toBeLessThan(0.99)
  const across = told.map(([x]) => x)
  expect(across).toEqual([...across].sort((a, b) => a - b))
  leave()
  mover.push([10, 0], 40)
  const { length } = told
  show(20)
  expect(told).toHaveLength(length)
})
it('goes on from where the last click would have ended', () => {
  mover.push([100, 0], 40)
  show(1)
  mover.push([100, 0], 40)
  show(60)
  expect(mover.at).toEqual([200, 0])
})
it('is pushed to the end of the board, and on over the wall by the next push', () => {
  // Many small ones, as a trackpad sends them for a while after the fingers have left it.
  for (let i = 0; i < 40; i++) {
    mover.push([90, -20], 40)
    show(1)
  }
  show(60)
  expect(mover.at).toEqual([1500, 0])
  mover.push([Infinity, 0], 90)
  show(90)
  expect(mover.at).toEqual([2000, 0])
})
it('stays where a hand has put it down, on a whole pixel', () => {
  mover.hold()
  mover.drag([333.4, 71.7])
  show(4)
  mover.letGo([0, 0])
  show(60)
  expect(mover.at).toEqual([333, 72])
  expect([view.scrollLeft, view.scrollTop]).toEqual([333, 72])
  expect(view.style.transform).toBe('')
  expect(mover.isMoving).toBe(false)
})
it('glides on both ways for a hand that was slanting', () => {
  mover.hold()
  mover.drag([100, 50])
  show(2)
  mover.letGo([1, 0.4])
  show(200)
  expect(mover.at).toEqual([210, 72])
})
it('tells everyone who follows it, also when it comes and goes', () => {
  const [first, second] = [vi.fn(), vi.fn()]
  const leave = followMover(first)
  followMover(second)
  setMover()
  expect(first).toHaveBeenCalledTimes(1)
  setMover(mover, { straight: (x) => x, drawn: () => drawn })
  expect(first).toHaveBeenCalledTimes(2)
  leave()
  mover.tell()
  expect(first).toHaveBeenCalledTimes(2)
  expect(second).toHaveBeenCalledTimes(3)
})
it('hears in the same picture what something else has moved', () => {
  const told = vi.fn()
  followMover(told)
  view.scrollLeft = 750
  view.dispatchEvent(new Event('scroll'))
  show(1)
  expect(told).toHaveBeenCalled()
  expect(placeOf()?.spot.left).toBe(-770)
  expect(placeOf()?.scale).toBe(1)
  // Also before the browser has told of it.
  view.scrollLeft = 900
  expect(placeOf()?.spot.left).toBe(-920)
})
it('is asked for its new place when it has been laid out anew', () => {
  const told = vi.fn()
  followMover(told)
  view.scrollTop = 40
  mover.tell()
  expect(told).toHaveBeenCalledOnce()
  expect(placeOf()?.spot.top).toBe(20)
})
it('stays where it is while the reader is on the way to the shelf', () => {
  view.room = {}
  mover.push([100, 0], 40)
  show(20)
  expect(view.scrollLeft).toBe(0)
})
it('is nowhere while no board is open', () => {
  setMover()
  expect(placeOf()).toBeUndefined()
})

it('is brought to what is looked for, right in front of its column', () => {
  setMover(mover, { straight: (x) => x + 9, drawn: () => drawn })
  Object.assign(view, {
    scrollTo: ({ left, top }: { left: number; top: number }) =>
      Object.assign(view, { scrollLeft: left, scrollTop: top }),
  })
  glide(view as unknown as HTMLElement, () => (view.scrollLeft = 700))
  show(60)
  expect(mover.at).toEqual([709, 0])
  // It is in sight now, and is only a little too far down.
  glide(view as unknown as HTMLElement, () => (view.scrollTop = 40))
  show(60)
  expect(mover.at).toEqual([709, 40])
})

it('is let go of with something written still in sight, and goes on from there', () => {
  mover.written = () => [-80, 900]
  const swipe = () => {
    mover.hold()
    mover.letGo([9, 0])
    show(200)
    return mover.at[0]
  }
  expect([swipe(), swipe()]).toEqual([900, 1500])
})
