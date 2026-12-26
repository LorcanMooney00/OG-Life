import { expect, test } from 'vitest'
import { BOARD, LONG, ROWS, STEP } from './boards'

/** Where the two boards in each row of public/room/oak.webp begin, for a length of 1. */
const JOINTS = [
  [0.0049, 0.4209],
  [0.2295, 0.667],
  [0.5098, 0.9141],
  [0.3154, 0.7197],
  [0.5244, 0.9775],
  [0.2119, 0.8232],
  [0.0928, 0.5801],
  [0.2676, 0.7441],
]
/** The same on the floor, where every row is moved along. */
const jointsOf = (row: number) =>
  JOINTS[row % ROWS].map((at) => at - row * STEP)

/** How close the ends of boards in two rows come to each other, in boards' widths. */
function closest(one: number, other: number) {
  const apart = jointsOf(one).flatMap((a) =>
    jointsOf(other).map((b) => Math.abs(a - b - Math.round(a - b))),
  )
  return (Math.min(...apart) * LONG) / BOARD
}

test('no two boards beside each other end at about the same place', () => {
  // More rows than there are on any screen.
  for (let row = 0; row < 200; row++) {
    expect(closest(row, row + 1)).toBeGreaterThan(1.5)
    expect(closest(row, row + 2)).toBeGreaterThan(0.9)
  }
})

test('the same row does not come again at the same place', () => {
  // Every other eight rows are turned round, and look like others.
  for (let row = 2 * ROWS; row < 100; row += 2 * ROWS) {
    const moved = row * STEP
    expect(Math.abs(moved - Math.round(moved)) * LONG).toBeGreaterThan(BOARD)
  }
})
