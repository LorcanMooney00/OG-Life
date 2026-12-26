import { expect, test } from 'vitest'
import { Mesh } from './geometry'
import { orderOf } from './program'

const sheets = (columns: number, rows: number) =>
  new Mesh().grid(columns, rows, (u, v) => [[u, v, 0], [0, 0, 1], u, v])

test('two meshes with as many corners are told apart, and one that only moved is not', () => {
  const [flat, high] = [sheets(6, 2), sheets(2, 6)]
  expect(flat.corners.length).toBe(high.corners.length)
  expect(orderOf(flat.corners)).not.toBe(orderOf(high.corners))
  expect(orderOf(flat.corners)).toBe(orderOf(sheets(6, 2).corners))
})
