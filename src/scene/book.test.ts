import { expect, test } from 'vitest'
import { leafMesh, spineMesh, type Volume } from './book'
import { STRIDE, type Mesh } from './geometry'

const book: Volume = {
  ...{ width: 400, height: 800, thick: 26, open: 0.4 },
  ...{ board: 6, lip: 9, near: 0.5 },
}
/** Where each spot is, which way it faces, its place in the picture, and how open. */
const spots = ({ data, size }: Mesh) =>
  Array.from({ length: size }, (_, i) => [
    ...data.slice(i * STRIDE, (i + 1) * STRIDE),
  ])

test('a spine goes from its top to its foot and from board to board', () => {
  const all = spots(spineMesh(book))
  expect(all).toHaveLength(17 * 111)
  const [first, last] = [all[0], all.at(-1)!]
  expect([first[1], last[1]]).toEqual([409, -409])
  // The front board is on its way over already, and the rear one is under the pages.
  expect(first[2]).toBeCloseTo(-4.6)
  expect(last[2]).toBeCloseTo(-32)
  for (const [, , , x, y, z, , , open] of all) {
    expect(Math.hypot(x, y, z)).toBeCloseTo(1)
    expect(open).toBeGreaterThan(0.4)
    expect(open).toBeLessThanOrEqual(1)
  }
})

test('a leaf lies flat before its turn and after it, on the other side', () => {
  const lie = (turn: number) => spots(leafMesh(book, turn, 2, 1, turn, turn))
  const [before, half, after] = [0, 0.5, 1].map(lie)
  const ends = [before, after].map((leaf) => new Set(leaf.map(([, , z]) => z)))
  expect(ends).toEqual([new Set([2]), new Set([1])])
  // It is bound at the left edge of the page, which is where its first spots are.
  const edge = (leaf: number[][]) => Math.round(leaf[26][0])
  expect([edge(before), edge(after)]).toEqual([200, -600])
  expect(Math.max(...half.map(([, , z]) => z))).toBeGreaterThan(200)
})
