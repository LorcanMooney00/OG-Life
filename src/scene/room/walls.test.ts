import { describe, expect, test } from 'vitest'
import { STRIDE, type Mesh } from '../geometry'
import { endsOf } from './ends'
import { SOME_ROOM, type Block } from './plan'
import { boardNet, wallNet } from './walls'

/** Where the three corners of each of its triangles are, across and up. */
const sheetsOf = ({ data, corners }: Mesh) =>
  Array.from({ length: corners.length / 3 }, (_, i) =>
    Array.from(corners.slice(3 * i, 3 * i + 3), (n) => [
      ...data.slice(n * STRIDE, n * STRIDE + 2),
    ]),
  )

/** How much wall they cover. */
const covered = (sheets: number[][][]) =>
  sheets.reduce((sum, [a, b, c]) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    return sum + Math.abs(area) / 2
  }, 0)

describe.each([0.49, 1, 1.125])('the wall of a room for a `k` of %s', (k) => {
  const larger = (block: Block) =>
    Object.fromEntries(
      Object.entries(block).map(([side, n]) => [side, n * k]),
    ) as Block
  const { wall, floor, rail, corner, ceiling, bookcase, board } = SOME_ROOM
  const plan = {
    ...{ ...SOME_ROOM, k, wall: wall * k, floor: floor * k, rail: rail * k },
    ...{ corner: corner * k, ceiling: ceiling * k },
    ...{ bookcase: larger(bookcase), board: larger(board) },
  }
  const mesh = wallNet(plan)
  const sheets = sheetsOf(mesh)

  test('covers everything over the rail once, but for what is behind the bookcase', () => {
    const [from, to] = endsOf(plan)
    const { left, right, top, foot } = plan.bookcase
    const high = plan.ceiling - plan.rail
    const hole = (right - left - 8) * (top - foot - 8)
    const whole = (plan.corner - from) * high
    expect(covered(sheets) / (whole - hole)).toBeCloseTo(1, 6)
    const other = covered(sheetsOf(boardNet(plan)))
    expect(other / ((to - plan.corner) * high)).toBeCloseTo(1, 6)
  })

  test('is not too much to draw', () => {
    expect(sheets.length).toBeLessThan(18000)
  })

  test('has the same corners as in any other room', () => {
    const other = wallNet(SOME_ROOM)
    expect(mesh.size).toBe(other.size)
    expect([...mesh.corners]).toEqual([...other.corners])
  })

  test('has no corner of its net right at the edge of the bookcase', () => {
    // There it would be half in the shade of that, and half beside it.
    const { left, right, top, foot } = plan.bookcase
    const beside = sheets.flat().filter(([, y]) => y < top && y > foot)
    for (const edge of [left, right]) {
      const near = Math.min(...beside.map(([x]) => Math.abs(x - edge)))
      expect(near).toBeGreaterThan(0.05)
    }
  })
})
