import { describe, expect, it } from 'vitest'
import { buildBookcase } from '../bookcase'
import { STRAIGHT_AHEAD, eyeAt } from '../eyes'
import { STRIDE, type Mesh } from '../geometry'
import type { Frame } from '../stage'
import type { Renderer } from '../renderer'
import { hungIn, roomMoved, sizeBeside } from '../size'
import { viewFrom } from '../view'
import { atBoard, eyesFor, standing, walk, type Pose } from '../walk'
import { DEEP } from './ceiling'
import { endsOf } from './ends'
import { SIDES, type Side } from './fold'
import { edgeOf, Further } from './further'
import { SOME_ROOM, type Plan } from './plan'
import { boardNet, wallBetween, wallNet } from './walls'

/** Where the corners of a net are, across and up. */
const cornersOf = ({ data }: Mesh) =>
  Array.from({ length: data.length / STRIDE }, (_, i) => [
    data[i * STRIDE],
    data[i * STRIDE + 1],
  ])
/** How far a place is past the end of one of the walls, if that is more than 0. */
const pastEnd = (plan: Plan, side: Side, x: number) =>
  side === 'books' ? endsOf(plan)[0] - x : x - endsOf(plan)[1]

describe.each([
  [390, 844],
  [844, 390],
  [820, 1180],
  [1440, 900],
  [3440, 1440],
  // Low windows on a wide screen.
  [2560, 600],
  [3440, 600],
  [3440, 400],
])('the end of either wall on %i by %i', (width, height) => {
  const eye = eyeAt(width, height)
  const screen = [width, height, eye]
  const room = buildBookcase({
    width,
    height,
    eye,
    solid() {},
  } as unknown as Renderer)
  /** The room with a board that is so wide, for a reader who has its left edge there and
   * all of it that large. It is as short as it gets, so one sees the most of the wall. */
  function setUp(wide: number, left: number, zoom = 1) {
    const spot = { left, top: 84, width: wide, height: 300 }
    const size = sizeBeside(room, spot.height)
    const hung = hungIn(room, size)
    const board = standing(hung, screen, { spot, zoom, above: 132 })
    const path = { ...board, page: atBoard(board, board.page, screen) }
    const from: Pose = {
      ...STRAIGHT_AHEAD,
      at: eyesFor(roomMoved(viewFrom(room, [0, 0]), eye, size), eye),
    }
    const { corner, floor, rail, ceiling, left: begins } = board
    const plan: Plan = {
      ...{ ...SOME_ROOM, k: room.k, size, wall: hung.rear },
      ...{ corner, floor, rail, ceiling },
      bookcase: {
        ...{ left: -hung.end, right: hung.end },
        ...{ top: hung.crown, foot: hung.foot, front: hung.front },
      },
      board: { ...SOME_ROOM.board, left: begins, right: begins + wide },
    }
    return { plan, way: (turned: number) => walk(path, from, turned) }
  }
  const frameFor = (pose: Pose) =>
    ({ ...pose, width, height, eye }) as unknown as Frame
  const sees = (plan: Plan, side: Side, pose: Pose) =>
    edgeOf(plan, side, frameFor(pose), eyesFor(pose.at, eye))
  /** From where to where there is any of a wall past its end. */
  function made(plan: Plan, side: Side, pose: Pose) {
    const solids: Record<string, Mesh> = {}
    const solid = (name: string, mesh: Mesh) => (solids[name] = mesh)
    const renderer = { solid } as unknown as Renderer
    const further = new Further(renderer, 'plaster', side, wallBetween)
    const shift = eyesFor(pose.at, eye)
    const names = further.inSight(plan, frameFor(pose), shift)
    expect(names).toEqual(Object.keys(solids))
    const across = names.flatMap((name) =>
      cornersOf(solids[name]).map(([x]) => x),
    )
    return across.length
      ? [Math.min(...across), Math.max(...across)]
      : undefined
  }

  it('is out of sight on all of the way', () => {
    const { plan, way } = setUp(width * 0.8, width * 0.1)
    for (let turned = 0; turned <= 1; turned += 0.01)
      for (const side of SIDES) {
        const pose = way(turned)
        // Whoever looks along a wall would see for ever, if it weren't for the other one.
        const isFaced = side === 'books' ? turned < 0.35 : turned > 0.65
        if (isFaced)
          expect(pastEnd(plan, side, sees(plan, side, pose))).toBeLessThan(0)
      }
  })

  it('is as it was for whoever has the board as large as usual', () => {
    const wide = 1.2 * width
    // As far aside as it goes.
    for (const left of [0.3 * width, 0.7 * width - wide]) {
      const { plan, way } = setUp(wide, left)
      expect(made(plan, 'board', way(1))).toBeUndefined()
    }
  })

  it('is further away for whoever has it very small', () => {
    for (const wide of [1600, 2600, 4300]) {
      const zoom = Math.min(0.45, (width - 40) / wide)
      // Only a quarter of the screen is left of it on one side, and more on the other.
      for (const left of [0.75 * width, 0.25 * width - wide * zoom]) {
        const { plan, way } = setUp(wide, left, zoom)
        const [, to] = endsOf(plan)
        const edge = sees(plan, 'board', way(1))
        const more = made(plan, 'board', way(1))
        expect(edge).toBeLessThan(Math.max(to, more?.[1] ?? 0))
        // It begins right where the wall ended.
        if (edge > to) expect(more![0]).toBeCloseTo(to, 2)
        // Floor and ceiling go on as far.
        expect(edge - plan.corner).toBeLessThan(DEEP)
      }
    }
  })

  it('has no gap between two lines of its net', () => {
    const { plan } = setUp(1600, 20, 0.2)
    const [from, to] = endsOf(plan)
    const rises = (mesh: Mesh, at: number) => {
      const edge = cornersOf(mesh).filter(([x]) => x === Math.fround(at))
      return [...new Set(edge.map(([, y]) => y))].sort((a, b) => a - b)
    }
    const [books, board] = [wallNet(plan), boardNet(plan)]
    expect(rises(board, to).length).toBeGreaterThan(80)
    expect(rises(wallBetween(plan, to, to + 900), to)).toEqual(rises(board, to))
    const left = wallBetween(plan, from - 900, from)
    expect(rises(left, from)).toEqual(rises(books, from))
  })
})
