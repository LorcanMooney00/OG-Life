import { describe, expect, it } from 'vitest'
import { buildBookcase } from '../bookcase'
import { STRIDE, type Mesh, type Point } from '../geometry'
import { eyeAt, type Frame, type Renderer } from '../renderer'
import { hungIn, roomMoved, sizeBeside } from '../size'
import { viewFrom } from '../view'
import { movedFor, standing, viewAt, walk } from '../walk'
import { endsOf } from './ends'
import { Further } from './further'
import { SOME_ROOM, type Plan } from './plan'
import { wallBetween, wallNet } from './walls'

/** Where the corners of a net are, across and up. */
const cornersOf = ({ data }: Mesh) =>
  Array.from({ length: data.length / STRIDE }, (_, i) => [
    data[i * STRIDE],
    data[i * STRIDE + 1],
  ])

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
])('the end of the wall on %i by %i', (width, height) => {
  const eye = eyeAt(width, height)
  const frame = { width, height, eye } as Frame
  const room = buildBookcase({ ...frame, solid() {} } as unknown as Renderer)
  /** The room with a board that is so wide, for a reader who has its left edge there and
   * all of it that large. It is as short as it gets, so one sees the most of the wall. */
  function setUp(wide: number, left: number, zoom = 1) {
    const spot = { left, top: 84, width: wide, height: 300 }
    const size = sizeBeside(room, spot.height)
    const hung = hungIn(room, size)
    const held = { spot, zoom, above: 132 }
    const board = standing(hung, [width, height, eye], held)
    const { left: from, plane } = board
    const plan: Plan = {
      ...{ ...SOME_ROOM, k: room.k, size, wall: hung.rear },
      ...{ floor: board.floor, rail: board.rail },
      bookcase: {
        ...{ left: -hung.end, right: hung.end },
        ...{ top: hung.crown, foot: hung.foot, front: hung.front },
      },
      board: { ...SOME_ROOM.board, left: from, right: from + wide },
    }
    const first = roomMoved(viewFrom(room, [0, 0]), eye, size)
    const way = (turned: number) =>
      movedFor(walk(board, viewAt(first, plane, eye), turned), plane, eye)
    return { plan, way }
  }
  /** From where to where one sees the wall. */
  function seen({ wall }: Plan, [x, , z]: Point) {
    const half = ((width / 2) * (eye - z - wall)) / eye
    return [-x - half, half - x]
  }
  /** What of it is made past the ends of the room, each from where to where. */
  function made(plan: Plan, moved: Point) {
    const solids: Record<string, Mesh> = {}
    const solid = (name: string, mesh: Mesh) => (solids[name] = mesh)
    const renderer = { solid } as unknown as Renderer
    const further = new Further(renderer, 'plaster', wallBetween)
    expect(further.inSight(plan, frame, moved)).toEqual(Object.keys(solids))
    const ends = ['left', 'right'].map((side) => solids['plaster ' + side])
    return ends.map((mesh) => {
      const across = mesh ? cornersOf(mesh).map(([x]) => x) : []
      return [Math.min(...across), Math.max(...across)]
    })
  }

  it('is out of sight on all of the way', () => {
    const { plan, way } = setUp(width * 0.8, width * 0.1)
    const [from, to] = endsOf(plan)
    for (let turned = 0; turned <= 1; turned += 0.01) {
      const [left, right] = seen(plan, way(turned))
      expect(left).toBeGreaterThan(from)
      expect(right).toBeLessThan(to)
    }
  })

  it('is as it was for whoever has the board as large as usual', () => {
    const wide = 1.2 * width
    // As far aside as it goes, and further back for as long as it moves.
    for (const left of [0.3 * width, 0.7 * width - wide]) {
      const { plan, way } = setUp(wide, left)
      const [x, y, z] = way(1)
      const none = [Infinity, -Infinity]
      expect(made(plan, [x, y, z - 0.15 * eye])).toEqual([none, none])
    }
  })

  it('is further away for whoever has it very small', () => {
    for (const wide of [1600, 2600, 4300]) {
      const zoom = Math.min(0.45, (width - 40) / wide)
      // Only a quarter of the screen is left of it on one side, and more on the other.
      for (const left of [0.75 * width, 0.25 * width - wide * zoom]) {
        const { plan, way } = setUp(wide, left, zoom)
        const [from, to] = endsOf(plan)
        const [before, after] = made(plan, way(1))
        const sight = seen(plan, way(1))
        expect(sight[0]).toBeGreaterThan(Math.min(from, before[0]))
        expect(sight[1]).toBeLessThan(Math.max(to, after[1]))
        // It begins right where the wall ended.
        if (sight[0] < from) expect(before[1]).toBeCloseTo(from, 2)
        if (sight[1] > to) expect(after[0]).toBeCloseTo(to, 2)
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
    const wall = wallNet(plan)
    expect(rises(wall, to).length).toBeGreaterThan(80)
    expect(rises(wallBetween(plan, to, to + 900), to)).toEqual(rises(wall, to))
    const left = wallBetween(plan, from - 900, from)
    expect(rises(left, from)).toEqual(rises(wall, from))
  })
})
