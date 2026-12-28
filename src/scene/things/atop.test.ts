import { describe, expect, it, vi } from 'vitest'
import { buildBookcase } from '../bookcase'
import { STRAIGHT_AHEAD } from '../eyes'
import { place, STRIDE, type Matrix, type Point } from '../geometry'
import type { Picture } from '../item'
import type { Renderer } from '../renderer'
import { viewFrom } from '../view'
import { atop } from './atop'
import { Things } from './things'

// Only what stands up there, or all the others would be made as well.
vi.mock('./christmas', async () => ({
  christmas: (await import('./atop')).atop,
}))
vi.mock('./everyday', async () => ({
  everyday: (await import('./atop')).atop,
}))

const screens = [
  [390, 844],
  [320, 568],
  [412, 915],
  [844, 390],
  [820, 1180],
  [1280, 800],
  [1440, 900],
  [2560, 1300],
]
const names = Object.keys(atop)
const made = names.map((name) => atop[name].make!())

/** The furthest that a thing goes to each side when it is moved like that. */
function extent(i: number, model: Matrix) {
  const from: Point = [Infinity, Infinity, Infinity]
  const to: Point = [-Infinity, -Infinity, -Infinity]
  for (const { mesh } of made[i])
    for (let v = 0; v < mesh.data.length; v += STRIDE)
      for (let axis = 0; axis < 3; axis++) {
        const n =
          model[axis] * mesh.data[v] +
          model[4 + axis] * mesh.data[v + 1] +
          model[8 + axis] * mesh.data[v + 2] +
          model[12 + axis]
        from[axis] = Math.min(from[axis], n)
        to[axis] = Math.max(to[axis], n)
      }
  return { from, to }
}

describe('what is kept on top of the bookcase', () => {
  it('takes no more triangles than it is worth', () => {
    const all = made.flat().map(({ mesh }) => mesh.corners.length / 3)
    expect(all.length).toBeLessThanOrEqual(5)
    expect(all.reduce((sum, n) => sum + n)).toBeLessThan(4000)
  })

  it.each(screens)('is only seen from further back, on %i by %i', (w, h) => {
    const eye = 2.3 * Math.max(h, w * 0.62)
    const renderer = {
      ...{ ...STRAIGHT_AHEAD, width: w, height: h, eye },
      ...{ solid: () => {}, saved: () => ({}) },
    } as unknown as Renderer
    const room = buildBookcase(renderer)
    const { k, body, crown, end, rear, wide } = room

    const [plant, stack] = names.map((name, i) => {
      const [{ at, turn }] = atop[name].places(room)
      // It stands on the lid, which is a little lower than the crown.
      expect(at[1]).toBeCloseTo(crown - 12 * k)
      const all = extent(i, place(at, k, turn))
      // It takes up no more room than is kept for it.
      const [wide, high, hangs] = atop[name].room.map((n) => n * k)
      expect(all.from[0]).toBeGreaterThan(at[0] - wide)
      expect(all.to[0]).toBeLessThan(at[0] + wide)
      expect(all.from[1]).toBeGreaterThan(at[1] - hangs - 0.01)
      expect(all.to[1]).toBeLessThan(at[1] + high)
      return all
    })
    for (const { from } of [plant, stack]) expect(from[2]).toBeGreaterThan(rear)
    expect(stack.to[0]).toBeLessThan(end)
    // The plant hangs over the corner of the crown, but not down to the shelves.
    expect(plant.from[0]).toBeGreaterThan(-wide - 40 * k)
    expect(plant.from[1]).toBeGreaterThan(body.brow * k)
    // There is nothing over the middle, where the wreath is at Christmas.
    expect(plant.to[0]).toBeLessThan(-200 * k)
    expect(stack.from[0]).toBeGreaterThan(200 * k)

    // Whatever is in the picture, or almost, changes the shadows in all of it. Under a
    // finger the shelf gives a little past its ends.
    const art = {} as Picture
    const things = new Things(renderer, art)
    things.arrange(room)
    const give = 1 / 12
    for (const aside of [-1 - give, -1, 0, 1, 1 + give])
      for (const down of [-give, 0, 1, 2, 2 + give]) {
        const model = place(viewFrom(room, [aside, down]))
        expect(things.items(model, art, false)).toHaveLength(0)
      }
    const back = place([0, -crown, -4 * eye])
    expect(things.items(back, art, true)).toHaveLength(made.flat().length)
  })
})
