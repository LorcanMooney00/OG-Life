import { describe, expect, it } from 'vitest'
import { buildBookcase, type Room } from './bookcase'
import type { Renderer } from './renderer'
import { Turn } from './turn'
import type { Way } from './gaze'
import { viewFrom } from './view'
import {
  along,
  roomSeen,
  isInSight,
  standing,
  walk,
  type Standing,
} from './walk'

/** How far over the rail the board hangs. */
const RAIL = 140
/** Phones, upright and on their side, a tablet and wide screens. */
const screens = [
  [390, 844],
  [320, 568],
  [412, 915],
  [844, 390],
  [820, 1180],
  [1280, 800],
  [1440, 900],
  [2560, 1300],
]
/** A board that fits on the screen, one with a long list on it, scrolled down and to
 * the right, and a wide one that opens left of its middle. */
const boards = [
  { left: 20, top: 77, width: 1050, height: 868 },
  { left: -640, top: -900, width: 1050, height: 2600 },
  { left: -900, top: 77, width: 2600, height: 1150 },
]
const cases = screens.flatMap((screen) =>
  boards.map((spot) => [screen, spot] as const),
)
const setUp = ([width, height]: number[]) => {
  const eye = 2.3 * Math.max(height, width * 0.62)
  const renderer = { width, height, eye, solid: () => {} }
  const room = buildBookcase(renderer as unknown as Renderer)
  /** Where a spot is on the screen, from its middle. */
  const project = (n: number, z: number, moved: number, back: number) =>
    ((n + moved) * eye) / (eye - z - back)
  return { eye, room, project }
}

/** Each place in the bookcase that the reader can look at. */
const ways = ({ rows }: Room): Way[] =>
  [-1, 0, 1].flatMap((aside) => rows.map((_, down): Way => [aside, down]))
/** How everything is moved on the way for whoever looked there. */
function seenAt(
  room: Room,
  [aside, down]: Way,
  board: Standing,
  eye: number,
  t: number,
) {
  const rest = 1 - along(t)
  const turned = walk(board, eye, t)
  return viewFrom(room, [aside * rest, down * rest]).map(
    (n, axis) => n + turned[axis],
  )
}

/** Whether all of it is in sight from furthest away. */
const fits = ({ width, near }: Standing, size: number[]) =>
  width * near < size[0]

describe('the way from the books to the board', () => {
  it.each(screens)('begins at the books on %i by %i', (...screen) => {
    const { eye, room, project } = setUp(screen)
    const board = standing(room, [...screen, eye], boards[0], RAIL)
    for (const n of walk(board, eye, 0)) expect(n).toBeCloseTo(0)
    // Not even pulled all the way to one side does the bookcase show its end.
    const inner = room.end - 38 * room.k
    const least = project(inner, room.rear, -1.083 * room.across, -room.back)
    expect(least).toBeGreaterThan(screen[0] / 2)
    // Nor its top.
    const top = project(room.cap - 34 * room.k, 24 * room.k, -30, -room.back)
    expect(top).toBeGreaterThan(screen[1] / 2)
  })

  it.each(cases)(
    'ends right where the page is, on %j with %j',
    (size, spot) => {
      const { eye, room, project } = setUp(size)
      const board = standing(room, [...size, eye], spot, RAIL)
      const [x, y, z] = walk(board, eye, 1)
      expect(x).toBeCloseTo(-board.page[0])
      expect(y).toBeCloseTo(-board.page[1])
      // As close to the board as to the page.
      expect(eye - z - board.plane).toBeCloseTo(eye)
      // Nothing of the bookcase is left at the edge, which would be gone at once.
      const last = project(room.end + 20, room.rear, x, z)
      expect(last).toBeLessThan(-size[0] / 2)
    },
  )

  it.each(cases)('takes over a step back, on %j with %j', (size, spot) => {
    const { eye, room } = setUp(size)
    const board = standing(room, [...size, eye], spot, RAIL)
    const [x, y, z] = walk({ ...board, ends: 0.9 }, eye, 1)
    expect(x).toBeCloseTo(-board.page[0])
    expect(y).toBeCloseTo(-board.page[1])
    expect(eye / (eye - z - board.plane)).toBeCloseTo(0.9)
  })

  it.each(cases)('shows all of the board on %j with %j', (size, spot) => {
    const { eye, room, project } = setUp(size)
    const board = standing(room, [...size, eye], spot, RAIL)
    const [x, y, z] = walk(board, eye, 0.5)
    const { left, top, width, height, plane, rail } = board
    const [from, to] = [left - 40, left + width + 40].map((n) =>
      project(n, plane, x, z),
    )
    if (fits(board, size)) {
      expect(from).toBeGreaterThan(-size[0] / 2)
      expect(to).toBeLessThan(size[0] / 2)
    } else {
      // Or as much as there is room for, with where it opens.
      expect(to - from).toBeGreaterThan(size[0])
      const opens = project(board.page[0], plane, x, z)
      expect(Math.abs(opens)).toBeLessThan(size[0] / 2)
    }
    expect(project(top, plane, y, z)).toBeLessThan(size[1] / 2)
    // All of it is over the tab at the bottom of the screen, unless the board is so
    // long that nothing could be made out from that far away.
    if (board.near > 0.2)
      expect(project(top - height, plane, y, z)).toBeGreaterThan(
        74 - size[1] / 2,
      )
    expect(top - height).toBeGreaterThan(rail)
  })

  it.each(cases)(
    'is unhurried from picture to picture, %j, %j',
    (size, spot) => {
      const { eye, room } = setUp(size)
      const board = standing(room, [...size, eye], spot, RAIL)
      const turn = new Turn()
      turn.go(1)
      let before = walk(board, eye, 0)
      while (turn.step(1000 / 60)) {
        const now = walk(board, eye, turn.at)
        const [near, last] = [now, before].map(
          ([, , z]) => eye / (eye - z - board.plane),
        )
        expect(Math.abs(Math.log(near / last))).toBeLessThan(0.1)
        for (const axis of [0, 1])
          expect(Math.abs(now[axis] - before[axis]) * near).toBeLessThan(
            0.12 * Math.max(...size),
          )
        before = now
      }
    },
  )

  it.each(cases)(
    'is the same in the end from anywhere, %j, %j',
    (size, spot) => {
      const { eye, room, project } = setUp(size)
      const board = standing(room, [...size, eye], spot, RAIL)
      for (const way of ways(room)) {
        let before = viewFrom(room, way)[0]
        for (let t = 0; t <= 0.42; t += 0.02) {
          // To the right from the first moment, whichever column that was.
          const [x] = seenAt(room, way, board, eye, t)
          expect(x).toBeLessThanOrEqual(before + 0.01)
          before = x
        }
        // By then all of the board is in sight, and in the middle.
        if (!fits(board, size)) continue
        const [x, , z] = seenAt(room, way, board, eye, 0.5)
        const { left, width, plane } = board
        const [from, to] = [left, left + width].map((n) =>
          project(n, plane, x, z),
        )
        expect(Math.abs(from + to)).toBeLessThan(size[0] * 0.06)
      }
    },
  )

  it.each(cases)(
    'has a floor and a wall wherever one looks, %j, %j',
    (size, spot) => {
      const { eye, room } = setUp(size)
      const board = standing(room, [...size, eye], spot, RAIL)
      const { floors: pieces, wall } = roomSeen(board, room, [...size, eye])
      for (const way of ways(room))
        for (let t = 0; t <= 1; t += 0.013) {
          const [x, y, z] = seenAt(room, way, board, eye, t)
          const far = (eye - z - room.rear) / eye
          const up = (size[1] / 2) * far - y
          for (const side of [-0.5, 0, 0.5]) {
            const over = side * size[0] * far - x
            if (over < room.end && up < room.cap) continue
            expect(over).toBeGreaterThan(wall.from)
            expect(over).toBeLessThan(wall.to)
            expect(up).toBeLessThan(wall.up)
          }
          const seen = pieces.filter((piece) =>
            isInSight(piece, [x, y, z], room, [...size, eye]),
          )
          // Those that are slow to draw are only there for who needs them.
          if (!way.some(Boolean)) expect(seen.length).toBeLessThan(3)
          for (const across of [-0.5, -0.2, 0.1, 0.5])
            for (const down of [0.1, 0.2, 0.3, 0.4, 0.5]) {
              // What of the floor is in that place on the screen, if it is there.
              const away = ((room.floor + y) * eye) / (-down * size[1])
              const deep = eye - z - away - room.rear
              if (away <= 0 || deep < 0) continue
              const over = (across * size[0] * away) / eye - x
              const isLaid = seen.some(
                ({ from, to, begins, deep: far }) =>
                  over >= from - 0.01 &&
                  over <= to + 0.01 &&
                  deep >= begins - 0.01 &&
                  deep <= begins + far + 0.01,
              )
              if (!isLaid)
                throw Error(`No floor at ${across}, ${down} from ${way}, ${t}`)
            }
        }
    },
  )
})
