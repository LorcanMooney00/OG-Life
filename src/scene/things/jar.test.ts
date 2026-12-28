import { describe, expect, it } from 'vitest'
import { bindings } from '../../lib/bindings'
import { buildBookcase, scaleOf } from '../bookcase'
import { apply, STRIDE, type Matrix, type Point } from '../geometry'
import { beside } from '../light/occlusion'
import { eyeAt } from '../eyes'
import type { Renderer } from '../renderer'
import { JAR, jar, markers } from './jar'
import { LONG, thickAt } from './jar/pen'
import { standing } from './jar/pens'

const parts = jar()
const [{ mesh: pens }, { mesh: label }] = parts
const glass = parts.at(-1)!.mesh
const both = [pens, label]
/** How far out the glass is on its inside, from its floor up to its lip. */
const inside = [
  [9, 23.4],
  [10, 26.6],
  [13, 29.2],
  [17, 30],
  [67, 30],
  [75.6, 28.9],
  [83.4, 26.3],
  [91, 24.2],
  [111, 24.2],
]
const roomAt = (y: number) => {
  const above = inside.findIndex(([high]) => high >= y)
  if (above < 0) return Infinity
  if (!above) return inside[0][1]
  const [[a, r], [b, s]] = [inside[above - 1], inside[above]]
  return r + ((s - r) * (y - a)) / (b - a)
}
/** The same spot, seen from a pen that stands there. */
const seenFrom = (to: Matrix, p: Point): Point => {
  const [x, y, z] = p.map((n, axis) => n - to[12 + axis])
  return [0, 4, 8].map(
    (i) => to[i] * x + to[i + 1] * y + to[i + 2] * z,
  ) as Point
}
/** From where to where it goes in one direction. */
const reach = (axis: 0 | 1 | 2) => {
  const all = both.flatMap(({ data }) => [
    ...data.filter((_, i) => i % STRIDE === axis),
  ])
  return [
    all.reduce((a, b) => Math.min(a, b)),
    all.reduce((a, b) => Math.max(a, b)),
  ]
}

describe('the jar of pens', () => {
  it('stands on the shelf, within its place in the row', () => {
    const [low, high] = reach(1)
    expect(low).toBeGreaterThan(0)
    expect(high).toBeLessThanOrEqual(JAR.high)
    const [left, right] = reach(0)
    expect(left).toBeGreaterThan(-JAR.wide / 2 - 1)
    expect(right).toBeLessThan(JAR.wide / 2 + 1)
    expect(reach(2)[0]).toBeGreaterThan(-60)
    const foot = glass.data.filter((_, i) => i % STRIDE === 1)
    expect(foot.reduce((a, b) => Math.min(a, b))).toBeCloseTo(0)
  })

  it('has glass that is as wide inside as its pens are fitted to', () => {
    const { data } = glass
    for (let i = 0; i < data.length; i += STRIDE) {
      const [x, y, z] = data.subarray(i, i + 3)
      // What is on the inside is below 0, see `glass`.
      if (data[i + 8] < 0 && y > 9.5 && y < 110)
        expect(Math.hypot(x, z)).toBeGreaterThan(roomAt(y) - 0.4)
    }
  })

  it('is no more than a phone can draw beside the books', () => {
    const all = both.reduce((n, { corners }) => n + corners.length / 3, 0)
    expect(all).toBeLessThan(14000)
    expect(glass.corners.length / 3).toBeLessThan(12000)
  })

  it('faces outwards all over', () => {
    for (const { data, corners } of both) {
      for (const n of data) expect(Number.isFinite(n)).toBe(true)
      const at = (spot: number, from: number) =>
        [0, 1, 2].map((i) => data[spot * STRIDE + from + i])
      let wrong = 0
      for (let i = 0; i < data.length / STRIDE; i++)
        if (Math.abs(Math.hypot(...at(i, 3)) - 1) > 0.001) wrong++
      expect(wrong).toBe(0)
      for (let i = 0; i < corners.length; i += 3) {
        const spots = [...corners.subarray(i, i + 3)]
        const [a, b, c] = spots.map((spot) => at(spot, 0))
        const [p, q] = [b, c].map((to) => to.map((n, axis) => n - a[axis]))
        const way = [
          p[1] * q[2] - p[2] * q[1],
          p[2] * q[0] - p[0] * q[2],
          p[0] * q[1] - p[1] * q[0],
        ]
        const long = Math.hypot(...way)
        const n = [0, 1, 2].map((axis) =>
          spots.reduce((sum, spot) => sum + at(spot, 3)[axis], 0),
        )
        const along = way.reduce((sum, m, axis) => sum + m * n[axis], 0)
        // One without any size faces nowhere.
        if (long > 0.001 && along < 0) wrong++
      }
      expect(wrong).toBe(0)
    }
  })

  it('has pens that go neither into each other nor through the glass', () => {
    const all = standing().map(({ mesh: { data }, to }) => {
      const spots: Point[] = []
      for (let i = 0; i < data.length; i += STRIDE)
        spots.push(apply(to, [data[i], data[i + 1], data[i + 2]]))
      return { to, spots }
    })
    for (const one of all) {
      for (const [x, y, z] of one.spots) {
        expect(y).toBeGreaterThan(8.9)
        expect(Math.hypot(x, z)).toBeLessThan(roomAt(y))
      }
      for (const other of all) {
        if (other === one) continue
        // All that sticks out of it, such as its clip.
        for (const spot of one.spots) {
          const [x, y, z] = seenFrom(other.to, spot)
          expect(Math.hypot(x, z)).toBeGreaterThan(thickAt(y))
        }
        // And all the way along it, as it has few spots of its own on its long side.
        for (let high = 0; high <= LONG; high += 2) {
          const [x, y, z] = seenFrom(other.to, apply(one.to, [0, high, 0]))
          if (y < 0 || y > LONG) continue
          const apart = Math.hypot(x, z)
          expect(apart).toBeGreaterThan(thickAt(high) + thickAt(y))
        }
      }
    }
  })

  it.each([
    [390, 844],
    [360, 640],
    [852, 393],
    [1440, 900],
  ])('is right of the last book at %i x %i', (width, height) => {
    const renderer = {
      ...{ width, height, eye: eyeAt(width, height), solid: () => {} },
    } as unknown as Renderer
    const room = buildBookcase(renderer)
    const { stout, gap } = scaleOf(width, height)
    const [place] = markers.markers.places(room)
    const last = bindings.length - 1
    const edge = room.books[last].x + (bindings[last].thick * stout) / 2
    const half = (JAR.wide * stout) / 2
    expect(place.at[0] - half - edge).toBeCloseTo(gap)
    // As far from the middle as the first book, where the bookends are.
    const first = room.books[0].x - (bindings[0].thick * stout) / 2
    expect(place.at[0] + half).toBeCloseTo(-first)
    // It takes light from the book beside it, but not above its rim.
    const crowd = beside(
      room,
      bindings.map(() => 0),
      last,
      [0, 0, 0],
    )
    expect(crowd[4]).toBeGreaterThan(edge)
    expect(crowd[6]).toBeLessThan(room.deck + JAR.high * stout)
  })
})
