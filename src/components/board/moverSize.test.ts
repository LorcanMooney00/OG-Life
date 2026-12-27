import { describe, expect, it } from 'vitest'
import {
  close,
  mover,
  scrolled,
  seenAt,
  show,
  underAt,
  view,
} from './fakes/fakeWall'
import { placeOf } from './glide'

describe('made larger and smaller', () => {
  const spot: [number, number] = [300, 260]
  it('keeps what is under the fingers there, and as large as they have left it', () => {
    const under = underAt(spot)
    mover.hold()
    for (let i = 0; i < 12; i++) {
      mover.pinch(1.04, spot)
      show(1)
      close(seenAt(under), spot)
    }
    mover.letGo([0, 0])
    const before = placeOf()!
    show(80)
    const { zoom, scale, spot: at } = placeOf()!
    expect(mover.isMoving).toBe(false)
    expect([zoom, scale]).toEqual([before.zoom, 1])
    expect(zoom).toBeCloseTo(1.04 ** 12)
    close([at.left, at.top], [before.spot.left, before.spot.top], 0)
  })
  it('gets no larger than twice, and no smaller than it is beside the bookcase', () => {
    mover.hold()
    mover.pinch(9, spot)
    show(1)
    expect(mover.zoom).toBe(2)
    mover.pinch(0.01, spot)
    show(1)
    // The screen is 800 wide, and the board is 2200. That leaves this much on either side.
    const { zoom: least } = mover
    expect(400 - least * 1100).toBeGreaterThan(200)
    expect(400 - least * 1100).toBeLessThan(250)
    // The fingers turn, and it goes along at once.
    mover.pinch(1.1, spot)
    show(1)
    expect(mover.zoom).toBeCloseTo(1.1 * least)
  })
  it('takes the step back that there was as a part of that, and nothing jumps', () => {
    mover.hold()
    for (let i = 0; i < 30; i++) {
      mover.drag([20, 0])
      show(1)
    }
    const { zoom, scale } = placeOf()!
    expect(scale).toBeLessThan(0.9)
    // The second finger comes. Until it is clear what they mean, all of that stays.
    mover.hold(true)
    const under = underAt(spot)
    for (let i = 0; i < 9; i++) {
      mover.drag([0, 1])
      show(1)
    }
    expect(mover.scale).toBe(scale)
    close(seenAt(under), [spot[0], spot[1] - 9 * scale], 1)
    mover.drag([0, -9])
    mover.pinch(1, spot)
    show(1)
    close(seenAt(under), spot)
    const now = placeOf()!
    expect(now.zoom * now.scale).toBeCloseTo(zoom * scale)
    expect(now.scale).toBe(1)
    // Nobody steps back again while there are two fingers on it.
    for (let i = 0; i < 30; i++) {
      mover.drag([20, 0])
      show(1)
    }
    expect(mover.scale).toBe(1)
  })
  it('steps closer again after two fingers that only moved it', () => {
    mover.hold()
    for (let i = 0; i < 6; i++) {
      mover.drag([20, 0])
      show(1)
    }
    const { scale } = mover
    expect(scale).toBeLessThan(1)
    mover.hold(true)
    mover.letGo([0, 0])
    show(1)
    expect(mover.scale).toBeGreaterThan(scale)
    show(60)
    expect([mover.scale, mover.zoom]).toEqual([1, 1])
  })
  it('goes through its usual size like through any other', () => {
    mover.hold(true)
    mover.pinch(0.95, spot)
    for (let i = 1; i <= 10; i++) {
      mover.pinch(1.01, spot)
      show(1)
      expect(mover.zoom).toBeCloseTo(0.95 * 1.01 ** i)
    }
  })
  it('is made larger by a wheel around the pointer, a little slowly', () => {
    const under = underAt(spot)
    mover.enlarge(1.2, spot, 40)
    mover.enlarge(1.2, spot, 40)
    show(4)
    expect(mover.zoom).toBeLessThan(1.4)
    close(seenAt(under), spot, 0)
    show(60)
    expect(mover.zoom).toBeCloseTo(1.44)
    close(seenAt(under), spot, 0)
  })
  it('goes on from what is seen when a trackpad pushes it and then makes it larger', () => {
    for (let i = 0; i < 14; i++) {
      mover.push([40, 0], 60)
      show(1)
    }
    const seen = () => mover.zoom * mover.scale
    let was = seen()
    expect(was).toBeLessThan(0.95)
    // It tells of both by turns.
    for (let i = 0; i < 10; i++) {
      mover.enlarge(1.02, spot, 0)
      show(1)
      expect(seen()).toBeCloseTo(was * 1.02, 3)
      was = seen()
      mover.push([90, 0], 60)
      show(3)
      expect(seen()).toBeCloseTo(was, 3)
    }
    show(80)
    mover.push([400, 0], 60)
    show(8)
    expect(mover.scale).toBeLessThan(1)
  })
  it('gets as close as it was going to, also when it is moved on the way', () => {
    mover.enlarge(0.5, spot, 0)
    show(20)
    mover.front = () => [2300, 1600]
    mover.come(spot)
    show(8)
    mover.push([0, 1], 60)
    expect(mover.goal).toBe(1)
    show(80)
    expect(mover.zoom).toBe(1)
    // And where it was going to, but for that one pixel.
    expect(scrolled()).toEqual([300, 101])
  })
  it('has its usual size again after as many steps back as forth', () => {
    for (const by of [0.8, 0.8, 1.25, 1.25]) {
      mover.enlarge(by, spot, 0)
      show(1)
    }
    expect(mover.zoom).toBe(1)
  })
  it('comes back with the finger after it got larger beside the fingers', () => {
    mover.enlarge(0.4, [400, 300], 0)
    mover.push([0, -9000], 1)
    show(80)
    mover.hold(true)
    // They are on the bare wall over it, and it goes away from there as far as it can.
    mover.pinch(2.5, [400, 10])
    show(1)
    const [, held] = mover.at
    mover.letGo([0, 0])
    show(80)
    expect(mover.at[1] - held).toBeCloseTo(100, -1)
  })
  it('is as large the next time, unless that was only to see all of it', () => {
    mover.enlarge(1.3, spot, 0)
    expect(mover.later).toBeCloseTo(1.3)
    mover.enlarge(0.4, spot, 0)
    expect(mover.later).toBe(1)
  })
  it('goes back to its usual size in front of the spot that is pressed', () => {
    mover.enlarge(0.5, spot, 0)
    show(1)
    expect(mover.isSmall).toBe(true)
    const under = underAt(spot)
    // What is in front of the reader is in the middle.
    mover.front = ([x, y]) => [x - 500, y - 450]
    mover.come(spot)
    show(90)
    expect(mover.zoom).toBe(1)
    close(seenAt(under), [400, 350], 0)
  })
  it('goes to a line with the pen, wherever a phone looks for that on the way', () => {
    mover.enlarge(2, spot, 0)
    show(1)
    mover.goToPen([2100, 1600], 1.2)
    expect(mover.goal).toBe(1.2)
    show(10)
    // It scrolls to where the line was, once its keyboard is there.
    view.scrollLeft += 80
    view.scrollTop += 30
    show(60)
    expect(mover.zoom).toBe(1.2)
    expect(scrolled()).toEqual([100, 130])
  })
  it('stays on the screen, and comes back there from beyond the end', () => {
    mover.enlarge(0.4, spot, 0)
    show(1)
    mover.hold()
    mover.drag([-2000, -2000])
    show(1)
    mover.letGo([0, 0])
    show(200)
    const [left, top] = seenAt([0, 0])
    expect(left).toBeLessThan(620)
    expect(top).toBeLessThan(540)
  })
  it('is not touched while the reader is on the way to the shelf', () => {
    view.room = {}
    mover.enlarge(2, spot, 0)
    mover.hold()
    mover.pinch(2, spot)
    mover.come(spot)
    show(3)
    expect(mover.zoom).toBe(1)
    // They have come to the board, and the same two fingers are still there.
    view.room = null
    mover.pinch(1.2, spot)
    show(1)
    expect(mover.zoom).toBeCloseTo(1.2)
    mover.letGo([0, 0])
  })
})
