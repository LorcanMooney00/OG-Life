import { describe, expect, it, vi } from 'vitest'
import type { Point } from '../../lib/hands/rest'
import type { Way } from '../../scene/gaze'
import { FakeHost, FakeRoom, screen, show, whole } from './fakes/fakeShelf'
import { ShelfMover } from './shelfMover'

function setUp(at: Way = [0, 0]) {
  const room = new FakeRoom()
  room.gaze.rest(at)
  const host = new FakeHost() as unknown as HTMLElement
  const mover = new ShelfMover(host, room.scene, () => false)
  mover.onRest = vi.fn()
  return { mover, room }
}
const size = (room: FakeRoom) => 1 / room.seen().far

it.each<Way>([
  [0, 0],
  [-1, 0],
  [0.4, 1],
  [1, 2],
])('has the shelves from %j on without moving them', (...at) => {
  const { mover, room } = setUp(at.flat() as unknown as Way)
  const { x, y, far } = room.seen()
  expect(mover.isFree).toBe(false)
  mover.hold(true)
  show(3)
  expect(mover.isFree).toBe(true)
  const seen = room.seen()
  expect(seen.x).toBeCloseTo(x)
  expect(seen.y).toBeCloseTo(y)
  expect(seen.far).toBeCloseTo(far)
})
it('takes them over halfway, and they go nowhere else then', () => {
  const { mover, room } = setUp()
  room.scene.look([1, 1])
  show(6)
  const { x } = room.seen()
  expect(x).toBeGreaterThan(20)
  mover.hold(true)
  show(40)
  expect(room.seen().x).toBeCloseTo(x)
})
it('leaves what is between two fingers where it is', () => {
  const { mover, room } = setUp()
  const spot: [number, number] = [130, 300]
  const under = room.under(spot)
  mover.hold(true)
  for (const by of [1.02, 1.1, 1.3, 0.9, 0.6, 0.7]) {
    mover.pinch(by, spot)
    show(1)
    room.under(spot).forEach((n, i) => expect(n).toBeCloseTo(under[i]))
  }
  expect(size(room)).toBeCloseTo(1.02 * 1.1 * 1.3 * 0.9 * 0.6 * 0.7)
})
it('stays as large as it was left, and where', () => {
  const { mover, room } = setUp()
  mover.hold(true)
  mover.pinch(1.7, [100, 200])
  show(1)
  const was = room.seen()
  mover.letGo([0, 0])
  show()
  const is = room.seen()
  expect(mover.isMoving).toBe(false)
  // On whole pixels.
  expect(Math.abs(is.x - was.x) / was.far).toBeLessThan(1)
  expect(Math.abs(is.y - was.y) / was.far).toBeLessThan(1)
  expect(is.far).toBeCloseTo(was.far)
  expect(mover.nearly()).toBeUndefined()
})
it('gets no larger than twice as large, and no smaller than all of the bookcase', () => {
  const { mover, room } = setUp()
  // Without a board there is no room to go back into.
  room.beside = undefined
  mover.hold(true)
  mover.pinch(9, [196, 426])
  show(1)
  expect(size(room)).toBeCloseTo(2)
  mover.pinch(0.01, [196, 426])
  show(1)
  const all = size(room) * (whole.right - whole.left)
  expect(all).toBeGreaterThan(0.7 * screen.width)
  expect(room.seen().overall).toBeUndefined()
})
describe('in a room', () => {
  /** With two fingers there, `by` so much in each picture. */
  const pinch = (mover: ShelfMover, by: number, spot: Point, pictures = 80) => {
    mover.hold(true)
    for (let i = 0; i < pictures; i++) {
      mover.pinch(by, spot)
      show(1)
    }
  }
  it('goes back into the corner, wherever the fingers are, and stays there', () => {
    const { mover, room } = setUp([1, 2])
    pinch(mover, 0.95, [40, 700])
    mover.letGo([0, 0])
    show()
    expect(room.seen().overall!.part).toBe(1)
    room
      .seen()
      .overall!.look.forEach((n) => expect(Math.abs(n)).toBeLessThan(1))
  })
  it('gets there without a jump', () => {
    const { mover, room } = setUp()
    mover.hold(true)
    let last = 0
    for (let i = 0; i < 80; i++) {
      mover.pinch(0.97, [90, 500])
      show(1)
      const part = room.seen().overall?.part ?? 0
      expect(part).toBeGreaterThanOrEqual(last)
      expect(part - last).toBeLessThan(0.1)
      last = part
    }
    expect(last).toBe(1)
  })
  it('lets them look around there, but not turn away', () => {
    const { mover, room } = setUp()
    pinch(mover, 0.95, [196, 426])
    mover.drag([30, 0])
    show(1)
    expect(room.seen().overall!.look[0]).toBeCloseTo(30, 0)
    mover.drag([2000, 0])
    mover.letGo([0, 0])
    show()
    // As far as the board goes on to the right, and less to the other side.
    expect(room.seen().overall!.look[0]).toBeLessThan(0.51 * screen.width)
    mover.drag([-4000, 0])
    mover.letGo([0, 0])
    show()
    expect(room.seen().overall!.look[0]).toBeGreaterThan(-0.31 * screen.width)
  })
  it('comes closer to what is under the hand, and goes to the board for that', () => {
    const { mover, room } = setUp()
    pinch(mover, 0.95, [196, 426])
    room.isOnBoard = true
    mover.turn = vi.fn()
    pinch(mover, 1.05, [300, 400], 1)
    expect(mover.turn).not.toHaveBeenCalled()
    // Once, however long it takes for the other page to come.
    pinch(mover, 1.05, [300, 400], 20)
    expect(mover.turn).toHaveBeenCalledOnce()
    expect(room.seen().overall!.part).toBe(1)
    room.isOnBoard = false
    pinch(mover, 1.05, [120, 400])
    expect(mover.turn).toHaveBeenCalledOnce()
    expect(room.seen().overall).toBeUndefined()
  })
})
it('is as good as back at a usual place that is close by', () => {
  const { mover, room } = setUp([0, 1])
  mover.hold(true)
  mover.pinch(1.06, [196, 426])
  mover.drag([8, -12])
  show(1)
  mover.letGo([0, 0])
  show()
  expect(mover.nearly()?.[1]).toBe(1)
  // Nobody sees that somebody else has them now.
  const was = room.seen()
  mover.letBe()
  room.scene.hand.begin(mover.nearly()!)
  show(5)
  expect(mover.isFree).toBe(false)
  expect(room.seen().x).toBeCloseTo(was.x)
  expect(room.seen().far).toBeCloseTo(was.far)
})
it('goes to one of the usual places, also when it is to stay larger there', () => {
  const { mover, room } = setUp()
  mover.hold(true)
  mover.pinch(0.3, [196, 426])
  mover.letGo([0, 0])
  show()
  mover.goToPlace([1, 1])
  show()
  expect(mover.nearly()).toEqual([1, 1])
  expect(size(room)).toBeCloseTo(1 / room.from([1, 1]).far, 3)
  mover.goToPlace([0, 0], 1.8)
  show()
  expect(size(room)).toBeCloseTo(1.8)
  expect(room.seen().x).toBeCloseTo(0, 0)
})
it('has none of them while the reader is on the way from the board', () => {
  const { mover, room } = setUp()
  room.isAway = true
  mover.hold(true)
  mover.drag([100, 0])
  mover.pinch(1.5, [196, 426])
  mover.letGo([1, 1])
  show(3)
  expect(mover.isFree).toBe(false)
  expect(room.seen()).toEqual(room.from([0, 0]))
  // Fingers that are still there then have it at once.
  room.isAway = false
  mover.pinch(1.5, [196, 426])
  show(1)
  expect(size(room)).toBeCloseTo(1.5)
})
