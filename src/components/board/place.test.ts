import { expect, it } from 'vitest'
import type { Area, Column } from './areas'
import { pensOf } from './place'

/** Columns next to each other, each of them 100 wide. */
const board = (...columns: [area: Area, nth?: number][]) =>
  columns.map(([area, nth = 0], i): Column => {
    const [left, right] = [i * 100 + 10, i * 100 + 110]
    return { area, nth, left, right, top: 0, bottom: 1, rows: [] }
  })

it('puts each pen under what is written with it, as near to Goals as there is any', () => {
  const columns = board(['soon'], ['today'], ['goals'], ['shopping'], ['notes'])
  expect(pensOf(columns, 10)).toEqual({ blue: 150, green: 250, black: 350 })
})
it('puts it under the first column of a list, also of one that begins on the right', () => {
  const columns = board(
    ['today', 1],
    ['today'],
    ['goals'],
    ['shopping'],
    ['shopping', 1],
  )
  expect(pensOf(columns, 10)).toEqual({ blue: 150, green: 250, black: 350 })
})
it('leaves out what nothing is written with', () => {
  expect(pensOf(board(['goals']), 10)).toEqual({ green: 50 })
})
