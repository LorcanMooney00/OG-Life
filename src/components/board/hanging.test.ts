import { expect, it } from 'vitest'
import { grownAt } from '../../lib/hands/gliding'
import { leastOf, nearEnd, placed, rangeOf, type Way } from './hanging'

/** A phone of 400 by 800, with a board of three columns, and 100 pixels of the scroller past
 * each of its edges. */
const across: Way = {
  ...{ from: 1000, before: 146, size: 1200, after: 146 },
  ...{ sight: 600, screen: 400, look: [110, 110] },
}
const down: Way = {
  ...{ from: 2000, before: 164, size: 1100, after: 234 },
  ...{ sight: 1000, screen: 800, look: [104, 72] },
}
/** From where to where the near edge of the board can be on the screen. */
const edges = (way: Way, zoom: number) => {
  const { from, before, sight, screen } = way
  const edge = from + zoom * before - (sight - screen) / 2
  const { wall } = rangeOf(way, zoom)
  return [edge - wall[1], edge - wall[0]]
}

it('goes from one end of the board to the other, and on over the wall', () => {
  const { board, wall } = rangeOf(across, 1)
  // At one end of it and at the other there are 46 pixels of the wall.
  expect(board).toEqual([1000, 1000 + 1200 + 2 * 146 - 600])
  expect(wall).toEqual([board[0] - 110, board[1] + 110])
})
it('has the ends as far from the edges of the screen at any size', () => {
  for (const zoom of [0.6, 1.5, 2]) {
    const { board } = rangeOf(across, zoom)
    expect(board[0]).toBeCloseTo(nearEnd(across, zoom))
    const left = placed(across.from + across.before, zoom, across) - board[0]
    const right =
      placed(across.from + across.before + across.size, zoom, across) - board[1]
    expect(left).toBeCloseTo(146)
    expect(right).toBeCloseTo(600 - 146)
  }
})
it('can have a small board anywhere on the screen, with some of it left', () => {
  // At 0.3 it is 360 wide and 330 high.
  expect(edges(across, 0.3)[0]).toBeCloseTo(100 - 360, 0)
  expect(edges(across, 0.3)[1]).toBeCloseTo(300, 0)
  expect(edges(down, 0.3)[0]).toBeCloseTo(200 - 330, 0)
  expect(edges(down, 0.3)[1]).toBeCloseTo(600, 0)
})
it('never jumps from one size to the next', () => {
  for (const way of [across, down])
    for (let zoom = 0.25; zoom < 2; zoom += 0.01) {
      const [a, b] = [rangeOf(way, zoom), rangeOf(way, zoom + 0.01)]
      for (const i of [0, 1]) {
        expect(Math.abs(b.wall[i] - a.wall[i])).toBeLessThan(22)
        expect(Math.abs(b.board[i] - a.board[i])).toBeLessThan(15)
      }
      expect(a.wall[0]).toBeLessThanOrEqual(a.board[0] + 1)
      expect(a.wall[1]).toBeGreaterThanOrEqual(a.board[1] - 1)
    }
})
it('gets so small that the bookcase is in sight beside it, but no smaller on a large screen', () => {
  // On a phone that is the edge of it, 330 pixels of the board from there.
  const least = leastOf([across, down])
  const beside = 200 - least * (600 + 330)
  expect(beside).toBeGreaterThan(20)
  expect(beside).toBeLessThan(40)
  const laptop = { ...across, size: 1900, sight: 1670, screen: 1470 }
  expect(leastOf([laptop, down])).toBeCloseTo(0.288, 2)
  const wide = { ...across, sight: 2700, screen: 2500 }
  expect(leastOf([wide, down])).toBe(0.3)
  // A board that goes down very far.
  const deep = { ...down, size: 3000 }
  expect(leastOf([wide, deep])).toBeCloseTo((1000 - 164 - 234) / 3000)
  // A window with less room than it takes around the board.
  expect(leastOf([across, { ...down, sight: 380 }])).toBe(0.1)
})
it('keeps what is at a spot of the view there when it grows', () => {
  const at: [number, number] = [1200, 2100]
  const spot: [number, number] = [340, 610]
  const zoomed = grownAt(at, 1.7, spot, [across, down])
  const under = (i: 0 | 1, at: number[], zoom: number) => {
    const { from } = [across, down][i]
    return (at[i] + spot[i] - from) / zoom
  }
  for (const i of [0, 1] as const)
    expect(under(i, zoomed, 1.7)).toBeCloseTo(under(i, at, 1))
})
