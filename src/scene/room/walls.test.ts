import { describe, expect, test } from 'vitest'
import { STRIDE } from '../geometry'
import { endsOf } from './ends'
import { SOME_ROOM, type Block } from './plan'
import { wallNet } from './walls'

describe.each([0.49, 1, 1.125])('the wall of a room for a `k` of %s', (k) => {
  const larger = (block: Block) =>
    Object.fromEntries(
      Object.entries(block).map(([side, n]) => [side, n * k]),
    ) as Block
  const { wall, floor, rail, bookcase, board } = SOME_ROOM
  const plan = {
    ...{ ...SOME_ROOM, k, wall: wall * k, floor: floor * k, rail: rail * k },
    ...{ bookcase: larger(bookcase), board: larger(board) },
  }
  const mesh = wallNet(plan)
  const [data, corners] = [[...mesh.data], [...mesh.corners]]
  const sheets = Array.from({ length: corners.length / 3 }, (_, i) =>
    corners
      .slice(3 * i, 3 * i + 3)
      .map((n) => data.slice(n * STRIDE, n * STRIDE + 2)),
  )

  test('covers everything over the rail once, but for what is behind the bookcase', () => {
    const [from, to] = endsOf(plan)
    const { left, right, top, foot } = plan.bookcase
    const all = sheets.reduce((sum, [a, b, c]) => {
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
      return sum + Math.abs(area) / 2
    }, 0)
    const high = Math.max(...sheets.flat().map(([, y]) => y))
    expect(high).toBeGreaterThan(top + 5000 * k)
    const hole = (right - left - 8) * (top - foot - 8)
    const whole = (to - from) * (high - plan.rail)
    expect(all / (whole - hole)).toBeCloseTo(1, 6)
  })

  test('is not too much to draw', () => {
    expect(sheets.length).toBeLessThan(18000)
  })

  test('has the same corners as in any other room, as the renderer keeps them', () => {
    const other = wallNet(SOME_ROOM)
    expect(mesh.size).toBe(other.size)
    expect(corners).toEqual([...other.corners])
  })

  test('has no corner of its net right at the edge of the bookcase', () => {
    // There it would be half in the shade of that, and half beside it.
    const { left, right, top, foot } = plan.bookcase
    for (const [x, y] of sheets.flat()) {
      if (y < top && y > foot) {
        expect(Math.abs(x - left)).toBeGreaterThan(0.05)
        expect(Math.abs(x - right)).toBeGreaterThan(0.05)
      }
    }
  })
})
