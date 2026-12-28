import { expect, test } from 'vitest'
import { CUTS, EDGES, END, LONG, PIECE } from './inlay'

/** Where the shorter board in each row of public/room/oak.webp begins, right after the one
 * that a piece of the border is cut from. */
const AFTER = [0.0049, 0.2295, 0.5098, 0.3154, 0.5244, 0.8232, 0.0928, 0.2676]

test('no joint of the picture is in a piece of the border', () => {
  CUTS.forEach((from, row) => {
    const long = (AFTER[row] - from + 1) % 1
    expect(END + PIECE / LONG).toBeLessThan(long - END / 2)
  })
})

test('its joints lie one after the other, with a line as wide on both sides of the band', () => {
  const [a, b, c, d] = EDGES
  expect([...EDGES].sort((x, y) => x - y)).toEqual(EDGES)
  expect(b - a).toBe(d - c)
})
