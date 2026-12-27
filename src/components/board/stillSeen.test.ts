import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { hangBoard, type On } from '../../scene/forTests'
import { BOARD } from '../../scene/room/boards'
import { folded } from '../../scene/room/fold'
import { divided } from '../../scene/room/wainscot'
import { ACROSS, REACH } from '../../scene/whiteboard/opposite'
import { OUT } from '../../scene/whiteboard/shapes'
import { mirrorAt, PENS, stillAt } from './still'
import { BOARDS } from './stillBeyond'

// The plan of the room asks whether it is dark.
beforeAll(() => {
  const documentElement = { dataset: { appearance: 'light' } }
  vi.stubGlobal('document', { documentElement })
})
afterAll(() => {
  vi.unstubAllGlobals()
})

/** The same board in the scene and in the pictures, for a reader who has it that many times
 * as large and so far from its usual place, and who may have stepped back a little. */
function both(on: On, [zoom, across, down, scale]: number[]) {
  const { onScreen, page, plans, renderer, stand, wall } = hangBoard(on, zoom, [
    ...[across, down],
  ])
  Object.assign(stand, { scale, middle: 0.4 * renderer.height })
  wall.rest(1)
  wall.hang(page)
  const plan = plans.at(-1)!
  const { left, top, front } = plan.board
  const screen: [number, number] = [renderer.width, renderer.height]
  return {
    ...{ plan, stand, at: stillAt(stand, screen) },
    mirror: Object.values(mirrorAt(stand, screen)).map(parseFloat),
    /** Where the scene has a spot so far from the corner of the board, before it or behind. */
    drawn: (x: number, y: number, before = 0) =>
      onScreen([folded(plan, 'board', [left + x, top - y, front + before])])[0],
  }
}
const isAt = (here: readonly number[], there: readonly number[]) =>
  here.forEach((n, i) => expect(n).toBeCloseTo(there[i], 6))

const PLACES = [
  [1, 0, 0, 1],
  [1, 0, 0, 0.93],
  [1, 700, 200, 1],
  [2, -300, -200, 1],
  [0.7, 100, 0, 0.93],
  [0.4, 60, 30, 1],
  [0.25, 0, -90, 1],
]
describe.each(['phone', 'laptop'] as const)('in pictures on a %s', (on) => {
  it.each(PLACES)(
    'has all of it where the scene draws the same, %d times as large, moved by %d and %d',
    (...where) => {
      const { at, drawn, plan, stand } = both(on, where)
      const { width, height } = stand.spot
      const px = (name: keyof typeof at) => parseFloat(at[name]!)
      const [x, y] = at.middle.split(' ').map(parseFloat)
      for (const [across, down] of [
        [0, 0],
        [width, height],
      ]) {
        for (const [name, before] of [
          ['board-is', 0],
          ['pens-are', PENS],
        ] as const) {
          const seen = [
            px('left') + x + (across - x) * px(name),
            px('top') + y + (down - y) * px(name),
          ]
          isAt(seen, drawn(across, down, before))
        }
        const wall = [
          px('wall-left') + across * px('wall-is'),
          px('wall-top') + down * px('wall-is'),
        ]
        isAt(wall, drawn(across, down, plan.wall - plan.board.front))
      }
    },
  )

  it.each(PLACES)(
    'has rail, fields and floor under it as well, %d times as large, moved by %d and %d',
    (...where) => {
      const { at, drawn, plan } = both(on, where)
      const { board, corner, floor, k, rail, wall } = plan
      const there = (across: number, up: number) =>
        drawn(across - board.left, board.top - up, wall - board.front)
      const is = +at['wall-is']
      expect(parseFloat(at['rail-at'])).toBeCloseTo(there(0, rail)[1], 6)
      const [edge, foot] = there(corner, floor)
      expect(parseFloat(at['floor-at'])).toBeCloseTo(foot, 6)
      const [upright] = there(divided(plan, 'board').first, rail)
      expect(parseFloat(at['wall-left']) - 288 * k * is).toBeCloseTo(upright, 6)

      // A gap between two of the boards, or between the same two of the next ones, goes right
      // into the corner of the room. All of them come from what is straight ahead.
      const [wide, , aside, high, middle, eyes] = at['floor-lies']
        .match(/-?[\d.]+(e-?\d+)?/g)!
        .map(Number)
      expect(wide).toBeCloseTo(BOARD * k * is, 6)
      expect(eyes + high).toBeCloseTo(foot, 6)
      const rounds = (edge - middle - aside) / wide / BOARDS
      expect(rounds).toBeCloseTo(Math.round(rounds), 6)
      // Far away, right over that corner, there is nothing left of what is beside it.
      isAt([middle, eyes], drawn(0, 0, -1e13))
    },
  )

  it.each(PLACES)(
    'shows the other side of the room where one sees it in the laminate, %d times as large',
    (...where) => {
      const { at, drawn, mirror, plan, stand } = both(on, where)
      const [wide, across, down] = mirror
      const [x, y] = at.middle.split(' ').map(parseFloat)
      const { width } = stand.spot
      const { k } = plan
      const is = +at['board-is']
      // It looks as if it were as far behind the board as it is before it.
      for (const [right, up] of [
        [0, 0],
        [880 * k, 330 * k],
        [-960 * k, -800 * k],
      ]) {
        const from = [
          width / 2 + across + (right / (2 * REACH * k)) * wide,
          down + (0.5 - up / (2 * REACH * k)) * wide,
        ]
        const seen = [
          parseFloat(at.left) + x + (from[0] - x) * is,
          parseFloat(at.top) + y + (from[1] - y) * is,
        ]
        isAt(seen, drawn(width / 2 + right, -OUT - up, -ACROSS * k))
      }
    },
  )
})
