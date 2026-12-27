import { describe, expect, it } from 'vitest'
import { QUARTER, seenAt } from './eyes'
import { takenBy } from './forTests'
import type { Point } from './geometry'
import { onWall } from './onWall'

const [width, height] = [390, 844]
const screen = { width, height, eye: 1900, lens: 0.6, aside: 30, low: -20 }

describe('a page that is flat on a wall', () => {
  it.each([
    ['the books', 0, [1, 0, 0]],
    ['the books, from the side', 0.6, [1, 0, 0]],
    ['the board, from the side', 0.9, [0, 0, 1]],
    ['the board', QUARTER, [0, 0, 1]],
  ] as [string, number, Point][])(
    'is where the scene draws it: %s',
    (_, turned, along) => {
      const from: Point = [420, 180, -300]
      const seen = { ...screen, turned }
      const held = { spot: { left: -120, top: 64 }, zoom: 0.7 }
      const { moves } = onWall(seen, from, along, held)
      for (const [x, y] of [
        [0, 0],
        [500, 0],
        [0, 700],
        [260, 340],
      ]) {
        const at = from.map((n, i) => n + x * along[i]) as Point
        const { left, top } = seenAt(seen, [at[0], at[1] - y, at[2]])
        const { across, down } = takenBy(moves, x, y)
        expect(held.spot.left + held.zoom * across).toBeCloseTo(left)
        expect(held.spot.top + held.zoom * down).toBeCloseTo(top)
      }
    },
  )

  it('is a surface of its own for Chrome, or that draws its strokes too thin', () => {
    const held = { spot: { left: 0, top: 0 }, zoom: 1 }
    const aside = { ...screen, turned: 0.6 }
    const { moves } = onWall(aside, [0, 0, 0], [0, 0, 1], held)
    expect(Number(moves.split(',')[10])).not.toBe(1)
  })

  it('is as far from its place as the furthest corner of the screen', () => {
    const straight = { ...screen, turned: 0, lens: 1, aside: 0, low: 0 }
    const spot = { left: 40, top: 60 }
    const from: Point = [40 - width / 2, height / 2 - 60, 0]
    const at = ([x, y, z]: Point) =>
      onWall(straight, [x, y, z], [1, 0, 0], { spot, zoom: 1 }).off
    expect(at(from)).toBeCloseTo(0)
    expect(at([from[0] + 3, from[1] - 4, 0])).toBeCloseTo(5)
  })
})
