import { describe, expect, it } from 'vitest'
import { buildBookcase } from './bookcase'
import { evenly } from './evenly'
import { QUARTER, rayOf, seenAt, STRAIGHT_AHEAD } from './eyes'
import { SCREENS, type On } from './forTests'
import type { Point } from './geometry'
import type { Renderer } from './renderer'
import { folded } from './room/fold'
import { hungIn, roomMoved, sizeBeside } from './size'
import { viewFrom } from './view'
import { along, eyesFor, standing, walk, wayTo, type Pose } from './walk'

type Screen = Record<'size' | 'board' | 'from', readonly number[]>
/** The way from the middle of the books to a board, which the reader has that many times as
 * large. */
function setUp({ size, board: spot, from: at }: Screen, zoom = 1) {
  const [width, height] = size
  const eye = 2.3 * Math.max(height, width * 0.62)
  const screen = [width, height, eye]
  const renderer = { width, height, eye, solid: () => {} } as never as Renderer
  const room = buildBookcase(renderer)
  const larger = sizeBeside(room, spot[1])
  const hung = hungIn(room, larger)
  const [left, top] = at.map((n) => n * zoom)
  const board = standing(hung, screen, {
    spot: { left, top, width: spot[0], height: spot[1] },
    ...{ zoom, above: 132 },
  })
  const path = wayTo(board, screen)
  const gazed = roomMoved(viewFrom(room, [0, 0]), eye, larger)
  const from: Pose = { ...STRAIGHT_AHEAD, at: eyesFor(gazed, eye) }

  /** Where a spot of the room is on the screen for somebody who stands there. */
  const seen = ({ at, ...aim }: Pose, spot: Point) => {
    const [x, y, z] = spot.map((n, i) => n - at[i])
    return seenAt({ width, height, eye, ...aim }, [x, y, z + eye])
  }
  /** From where to where across the screen they have the bookcase, and the board. */
  const ends = (pose: Pose) => {
    const { plane, width } = board
    const y = pose.at[1]
    return {
      bookcase: [-hung.wide, hung.wide].map((x) =>
        seen(pose, [x, y, hung.front]),
      ),
      board: [board.left, board.left + width].map((x) =>
        seen(pose, folded(board, 'board', [x, y, plane])),
      ),
    }
  }
  /** What is in the middle of the screen, on one of the walls. */
  const middle = ({ at, ...aim }: Pose) => {
    const { corner, wall } = board
    const spot = [width / 2, height / 2] as [number, number]
    const [x, y, z] = rayOf({ width, height, eye, ...aim }, spot)
    const off = Math.min(
      x > 0 ? (corner - at[0]) / x : Infinity,
      z < 0 ? (wall - at[2]) / z : Infinity,
    )
    const [a, b, c] = at
    return { spot: [a + off * x, b + off * y, c + off * z] as Point, ...aim }
  }
  return {
    ...{ board, ends, from, height, hung, middle, path, screen, seen, width },
  }
}
const cases = (Object.keys(SCREENS) as On[]).flatMap((on) =>
  [0.3, 1, 2].map((zoom) => [on, zoom] as const),
)
/** Some places on the way, from the first to the last. */
const parts = Array.from({ length: 101 }, (_, i) => i / 100)

describe('the room', () => {
  it('has bookcase and board as far from the corner, and at one height', () => {
    const { board, hung } = setUp(SCREENS.laptop)
    const { corner, left, top, height, rail, floor } = board
    expect(corner - hung.end).toBeCloseTo(left - corner)
    expect(top - height).toBeCloseTo(hung.foot)
    expect(rail).toBeCloseTo(hung.foot - 132)
    expect(floor).toBeLessThan(rail)
  })

  it('is higher than all that hangs there, also on a phone on its side', () => {
    const { board, hung } = setUp({
      size: [852, 393],
      board: [2310, 1233],
      from: [0, 90],
    })
    expect(board.top).toBeGreaterThan(hung.crown)
    expect(board.ceiling).toBeGreaterThan(board.top + 200 * hung.k)
  })
})

describe.each(cases)('the way on a %s to a board %d as large', (on, zoom) => {
  const { board, ends, from, height, path, screen, width, ...set } = setUp(
    SCREENS[on],
    zoom,
  )
  const { middle, seen } = set

  it('begins and ends right in front of them', () => {
    expect(walk(path, from, 0)).toBe(from)
    const { at, turned } = walk(path, from, 1)
    expect(turned).toBe(QUARTER)
    // It gets there from both sides without a jump.
    const close = (a: Point, b: Point) =>
      a.forEach((n, i) => expect(Math.abs(n - b[i])).toBeLessThan(1))
    close(walk(path, from, 1e-6).at, from.at)
    close(walk(path, from, 1 - 1e-6).at, at)
  })

  it('has both in sight halfway', () => {
    const { bookcase, board } = ends(walk(path, from, 0.5))
    const isIn = ({ left }: { left: number }) => left > 0 && left < width
    expect(bookcase.every(isIn)).toBe(true)
    expect(isIn(board[0])).toBe(true)
    // There is no room for all of the board on a phone, but for half of it.
    const [near, far] = board.map(({ left }) => left)
    if (on === 'phone') expect(far).toBeLessThan(width + 0.6 * (far - near))
    else expect(isIn(board[1])).toBe(true)
  })

  it('never goes past either end, nor through anything', () => {
    const { ceiling, corner, floor, wall } = board
    let last = -1
    for (const { at, turned } of parts.map((t) => walk(path, from, t))) {
      expect(turned).toBeGreaterThan(last)
      expect(turned).toBeLessThanOrEqual(QUARTER)
      last = turned
      const [x, y, z] = at
      expect(corner - x).toBeGreaterThan(300)
      expect(z - wall).toBeGreaterThan(300)
      expect(Math.min(y - floor, ceiling - y)).toBeGreaterThan(200)
    }
  })

  it('always has one of them in sight, and goes by evenly', () => {
    const at = evenly((t) => walk(path, from, t), path, screen)
    const poses = parts.map((t) => walk(path, from, at(t)))
    for (const pose of poses) {
      const isThere = Object.values(ends(pose)).some(
        ([a, b]) => a.far > 0 && a.left < width && (b.far < 0 || b.left > 0),
      )
      expect(isThere).toBe(true)
    }
    // How far that goes which is in the middle of the screen, as large as one sees it.
    const goes = poses.slice(1).map((next, i) => {
      const { spot, lens } = middle(poses[i])
      const { left, top } = seen(next, spot)
      return Math.hypot(left - width / 2, top - height / 2) / lens
    })
    const mean = goes.reduce((sum, n) => sum + n) / goes.length
    expect(Math.max(...goes)).toBeLessThan(2.5 * mean)
    expect(Math.max(...goes)).toBeLessThan(0.05 * Math.max(width, height))
  })
})

it('steps back from the shelves before it turns to the board', () => {
  expect(along(0)).toBe(0)
  expect(along(0.2)).toBeGreaterThan(0.4)
  expect(along(0.4)).toBe(1)
  expect(along(1)).toBe(1)
})
