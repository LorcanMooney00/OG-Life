import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { QUARTER, seenAt } from './eyes'
import { apart, hangBoard, type On } from './forTests'
import type { Point } from './geometry'
import { lookFrom } from '../lib/hands/overall'
import { HALF_TURNED, partOf, type Overall } from './overall'
import { atBoard, atShelf, type Pose } from './walk'

/** Both screens, and the board as large as the reader has it once all of it is in sight. */
const ALL: [On, number][] = [
  ['phone', 0.2],
  ['laptop', 0.3],
]
beforeAll(() => {
  vi.stubGlobal('document', { documentElement: { dataset: {} } })
})
afterAll(() => void vi.unstubAllGlobals())

const inCorner: Overall = { part: 1, look: [0, 0] }

const setUp = (on: On, zoom: number, overall?: Overall, moved?: number[]) => {
  const hung = hangBoard(on, zoom, moved)
  hung.stand.overall = overall
  hung.wall.hang(hung.page)
  hung.wall.rest(1)
  hung.wall.arrange()
  return hung
}
type Hung = ReturnType<typeof setUp>
const standingOf = ({ wall }: Hung) =>
  (wall as unknown as { board: Parameters<typeof atBoard>[0] }).board
const sizeOf = ({ renderer }: Hung) => [
  ...[renderer.width, renderer.height, renderer.eye],
]
const poseOf = (hung: Hung, overall?: Overall) => {
  const board = standingOf(hung)
  return atBoard(board, { ...board.page, overall }, sizeOf(hung))
}

describe('how much of the room one sees', () => {
  it('begins with all of one wall, and ends with both', () => {
    expect(partOf(1, 0.3)).toBe(0)
    expect(partOf(0.37, 0.3)).toBe(0)
    expect(partOf(0.3, 0.3)).toBeGreaterThan(0)
    expect(partOf(0.3, 0.3)).toBeLessThan(0.3)
    expect(partOf(0.3 / 1.6, 0.3)).toBe(1)
    expect(partOf(0.01, 0.3)).toBe(1)
  })
})

describe.each(ALL)('right in the corner on a %s', (on, zoom) => {
  it('one looks at both walls from the same angle, and as far away', () => {
    const hung = setUp(on, zoom, inCorner)
    const { corner, wall } = standingOf(hung)
    const { at, turned } = poseOf(hung, inCorner)
    expect(turned).toBe(HALF_TURNED)
    expect(corner - at[0]).toBeCloseTo(at[2] - wall)
  })

  it('one has all of the bookcase in sight, and most of the board', () => {
    const hung = setUp(on, zoom, inCorner)
    const { onScreen, plans, renderer, drawn } = hung
    const { bookcase, wall } = plans.at(-1)!
    const middle = (bookcase.top + bookcase.foot) / 2
    const [[first]] = onScreen([[bookcase.left, middle, wall]])
    const board = drawn().map(([left]) => left)
    const [from, to] = [Math.min(...board), Math.max(...board)]
    expect(first).toBeGreaterThan(0)
    expect((renderer.width - from) / (to - from)).toBeGreaterThan(0.5)
    // Below the head of the page.
    const [[, high]] = onScreen([[bookcase.left, bookcase.top, wall]])
    expect(Math.min(high, ...drawn().map(([, top]) => top))).toBeGreaterThan(60)
    // And they take up most of it.
    expect(to - first).toBeGreaterThan(renderer.width)
  })

  it('one gets to see the far end of the board by looking aside', () => {
    const { width, height } = setUp(on, zoom).renderer
    const look = lookFrom([9999, 0], [0, 0], [width, height])
    const { drawn } = setUp(on, zoom, { part: 1, look })
    const end = Math.max(...drawn().map(([left]) => left))
    expect(end / width).toBeLessThan(1)
    expect(end / width).toBeGreaterThan(0.6)
  })

  it('it is the same from the shelves', () => {
    const hung = setUp(on, zoom, inCorner)
    const { plan, whole } = hung.wall
    const there = atShelf(
      { x: 0, y: 0, far: 4, overall: inCorner },
      hung.renderer,
      plan,
      whole,
    )
    const { at, ...aim } = poseOf(hung, inCorner)
    const { at: other, ...same } = there
    other.forEach((n, i) => expect(n * plan!.size).toBeCloseTo(at[i]))
    expect(same.turned).toBe(aim.turned)
    expect(same.lens).toBe(aim.lens)
    expect(same.aside).toBeCloseTo(aim.aside)
    expect(same.low).toBeCloseTo(aim.low)
  })

  it('the writing is on the board, at any angle on the way', () => {
    for (const part of [0.01, 0.3, 0.7, 1])
      for (const look of [
        [0, 0],
        [60, -20],
      ] as const) {
        const { drawn, look: seen, stand } = setUp(on, zoom, { part, look })
        const { written, isAhead } = seen()
        expect(isAhead).toBe(true)
        expect(stand.zoom).toBe(zoom)
        expect(apart(written, drawn())).toBeLessThan(0.5)
      }
  })

  it('one gets there without a jump, and never through a wall', () => {
    const hung = setUp(on, zoom, inCorner)
    const { corner, wall, floor, ceiling } = standingOf(hung)
    const [width, height, eye] = sizeOf(hung)
    const poses = Array.from({ length: 101 }, (_, i) =>
      poseOf(hung, { part: i / 100, look: [0, 0] }),
    )
    const spot: Point = [corner, (floor + ceiling) / 2, wall]
    const seen = ({ at, ...aim }: Pose) => {
      const [x, y, z] = spot.map((n, i) => n - at[i])
      return seenAt({ width, height, eye, ...aim }, [x, y, z + eye])
    }
    poses.forEach((pose, i) => {
      const [x, y, z] = pose.at
      expect(corner - x).toBeGreaterThan(300)
      expect(z - wall).toBeGreaterThan(300)
      expect(y).toBeGreaterThan(floor)
      expect(y).toBeLessThan(ceiling)
      if (!i) return
      const [is, was] = [pose, poses[i - 1]]
      expect(is.turned).toBeLessThan(was.turned)
      expect(Math.abs(seen(is).left - seen(was).left)).toBeLessThan(width / 20)
    })
    expect(poses[0].turned).toBe(QUARTER)
  })

  it('all of a wall counts as what hangs on it', () => {
    const hung = setUp(on, zoom, inCorner)
    const { gazed, onScreen, renderer, wall } = hung
    const { corner, floor, wall: rear } = standingOf(hung)
    const [[left]] = onScreen([[corner, floor, rear]])
    const isOn = (spot: [number, number]) =>
      wall.isOnBookcase(wall.view(gazed), spot)
    const { width, height } = renderer
    for (const top of [0.3, 0.5, 0.7]) {
      expect(isOn([left - 3, top * height])).toBe(true)
      expect(isOn([2, top * height])).toBe(true)
      expect(isOn([left + 3, top * height])).toBe(false)
      expect(isOn([width - 2, top * height])).toBe(false)
    }
  })

  it('a wall is still one for whoever looks to one side by hand', () => {
    const { width, height } = setUp(on, zoom).renderer
    const look = lookFrom([9999, 0], [0, 0], [width, height])
    const hung = setUp(on, zoom, { part: 1, look })
    const { gazed, onScreen, renderer, wall } = hung
    const { corner, floor, wall: rear } = standingOf(hung)
    const [[left]] = onScreen([[corner, floor, rear]])
    const isOn = (across: number) =>
      wall.isOnBookcase(wall.view(gazed), [across, renderer.height / 2])
    expect(isOn(left - 3)).toBe(true)
    expect(isOn(left + 3)).toBe(false)
  })

  it('nothing jumps for whoever turns back on the way to the shelves', () => {
    const hung = setUp(on, zoom, inCorner)
    const { next, renderer, stand, wall } = hung
    wall.go(0)
    for (let i = 0; i < 25; i++) next()
    const { turned } = renderer
    // The board is as it starts by then.
    Object.assign(stand, { zoom: 1, overall: undefined })
    stand.spot.left = (renderer.width - stand.spot.width) / 2
    stand.spot.top = (renderer.height - stand.spot.height) / 2
    wall.go(1)
    let last = turned
    let before = 0
    let isMoving = true
    for (let i = 0; isMoving && i < 400; i++) {
      isMoving = next()
      // It goes faster and slower bit by bit.
      const step = renderer.turned - last
      expect(Math.abs(step)).toBeLessThan(0.08)
      expect(Math.abs(step - before)).toBeLessThan(0.03)
      before = step
      last = renderer.turned
    }
    expect(last).toBe(QUARTER)
  })

  it('a spot of the screen is where one would have it straight ahead', () => {
    const hung = setUp(on, zoom, { part: 0.8, look: [10, 5] })
    const { drawn, had, wall, gazed } = hung
    const straight = had()
    drawn().forEach(([left, top], i) => {
      const to = wall.straight(wall.view(gazed), [left, top])
      to.forEach((n, axis) => expect(n).toBeCloseTo(straight[i][axis], 1))
    })
  })
})
