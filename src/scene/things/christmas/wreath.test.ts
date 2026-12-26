import { expect, it } from 'vitest'
import { buildBookcase } from '../../bookcase'
import { AHEAD } from '../../bookcase/crown'
import type { Renderer } from '../../renderer'
import { around } from '../../light/shadow'
import { christmas } from '../christmas'
import { onCrown, trimming, wreath } from './wreath'

const parts = [...wreath(), ...trimming()]
const boxes = parts.map(({ mesh }) => around(mesh))
/** How far it goes that way: across, up or to the reader. */
const least = (axis: number) => Math.min(...boxes.map(([low]) => low[axis]))
const most = (axis: number) => Math.max(...boxes.map(([, high]) => high[axis]))

it.each([
  [390, 844],
  [844, 390],
  [1440, 900],
])('hangs from the crown, over the frieze, on %i by %i', (width, height) => {
  const eye = 2.3 * Math.max(height, width * 0.62)
  const renderer = { width, height, eye, solid: () => {} }
  const room = buildBookcase(renderer as unknown as Renderer)
  const { k, crown, body } = room
  const [{ at }] = onCrown(room)
  expect(at[0]).toBe(0)
  // Its ribbon lies on top of that, and goes down in front of its lip.
  const over = at[1] / k + most(1) - crown / k
  expect(over).toBeGreaterThan(0)
  expect(over).toBeLessThan(1)
  expect(at[2] / k).toBeGreaterThan(AHEAD)
  // Under the frieze it would be in sight of the reader at the books.
  expect(at[1] / k + least(1)).toBeGreaterThan(body.brow + 10)
})

it('is as large as it is taken for', () => {
  const [wide, high, hangs] = christmas.wreath.room
  expect(Math.max(most(0), -least(0))).toBeLessThan(wide)
  expect(most(1)).toBeLessThan(high)
  expect(-least(1)).toBeLessThan(hangs)
})

it('is light enough to be drawn in passing', () => {
  const corners = parts.reduce((sum, { mesh }) => sum + mesh.corners.length, 0)
  expect(corners / 3).toBeLessThan(3000)
  expect(parts).toHaveLength(3)
  for (const { mesh } of parts)
    expect(mesh.data.every(Number.isFinite)).toBe(true)
})
