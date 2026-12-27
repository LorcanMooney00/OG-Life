import { expect, it, vi } from 'vitest'
import {
  drawn,
  gone,
  mover,
  scrolled,
  show,
  view,
  writing,
} from './fakes/fakeWall'
import { followMover, glide, placeOf, setMover } from './glide'

it('tells in each picture where exactly the writing is', () => {
  const told: number[][] = []
  const leave = followMover(() => {
    const { spot, scale, pens } = placeOf()!
    const [x, y] = writing()
    expect(spot.left).toBeCloseTo(50 - x, 6)
    expect(spot.top).toBeCloseTo(70 - y, 6)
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
  expect(gone()).toEqual([200, 0])
})
it('is pushed to the end of the board, and on over the wall by the next push', () => {
  // Many small ones, as a trackpad sends them for a while after the fingers have left it.
  for (let i = 0; i < 40; i++) {
    mover.push([90, -20], 40)
    show(1)
  }
  show(60)
  // It was at the upper end of the board already.
  expect(gone()).toEqual([1500, -91])
  mover.push([Infinity, 0], 90)
  show(90)
  expect(gone()).toEqual([1626, -91])
})
it('stays where a hand has put it down, on a whole pixel', () => {
  mover.hold()
  mover.drag([333.4, 71.7])
  show(4)
  mover.letGo([0, 0])
  show(60)
  expect(gone()).toEqual([333, 72])
  expect(scrolled()).toEqual([333, 72])
  expect(view.style.transform).toBe('')
  expect(mover.isMoving).toBe(false)
})
it('glides on both ways for a hand that was slanting', () => {
  mover.hold()
  mover.drag([100, 50])
  show(2)
  mover.letGo([1, 0.4])
  show(200)
  expect(gone()).toEqual([210, 72])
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
  view.scrollLeft = 2750
  view.dispatchEvent(new Event('scroll'))
  show(1)
  expect(told).toHaveBeenCalled()
  expect(placeOf()?.spot.left).toBe(-700)
  expect(placeOf()?.scale).toBe(1)
  // Also before the browser has told of it.
  view.scrollLeft = 2900
  expect(placeOf()?.spot.left).toBe(-850)
})
it('is asked for its new place when it has been laid out anew', () => {
  const told = vi.fn()
  followMover(told)
  view.scrollTop = 1540
  mover.tell()
  expect(told).toHaveBeenCalledOnce()
  expect(placeOf()?.spot.top).toBe(30)
})
it('says when it is at rest, and never on the way there', () => {
  const rest = vi.fn(() => expect(mover.isMoving).toBe(false))
  mover.onRest = rest
  mover.push([300, 120], 40)
  // Laid out anew on the way, it isn't at rest yet.
  show(3)
  mover.tell()
  expect(rest).not.toHaveBeenCalled()
  show(80)
  expect(rest).toHaveBeenCalledOnce()
  mover.tell()
  expect(rest).toHaveBeenCalledTimes(2)
  mover.hold()
  mover.pinch(1.5, [400, 350])
  mover.halt()
  expect(rest).toHaveBeenCalledTimes(3)
})
it('stays where it is while the reader is on the way to the shelf', () => {
  view.room = {}
  mover.push([100, 0], 40)
  show(20)
  expect(scrolled()).toEqual([0, 0])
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
  glide(view as unknown as HTMLElement, () => (view.scrollLeft = 2700))
  show(60)
  expect(gone()).toEqual([709, 0])
  // It is in sight now, and is only a little too far down.
  glide(view as unknown as HTMLElement, () => (view.scrollTop = 1540))
  show(60)
  expect(gone()).toEqual([709, 40])
  // A column may be wider than the screen there, and the line begins at its edge.
  mover.enlarge(1.5, [300, 260], 0)
  show(1)
  glide(view as unknown as HTMLElement, () => (view.scrollLeft = 3000))
  show(60)
  expect(gone()[0]).toBe(1000)
})

it('is let go of with something written still in sight, and goes on from there', () => {
  mover.written = () => [2420, 3400]
  const swipe = () => {
    mover.hold()
    mover.letGo([9, 0])
    show(200)
    return gone()[0]
  }
  expect([swipe(), swipe()]).toEqual([900, 1500])
})
