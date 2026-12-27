import { describe, expect, it } from 'vitest'
import { bindings } from '../../lib/bindings'
import { buildBookcase, scaleOf } from '../bookcase'
import { STRIDE } from '../geometry'
import { beside } from '../light/occlusion'
import { eyeAt, type Renderer } from '../renderer'
import { JAR, jar, markers } from './jar'

const [{ mesh }] = jar()
/** From where to where it goes in one direction. */
const reach = (axis: 0 | 1 | 2) => {
  const all = mesh.data.filter((_, i) => i % STRIDE === axis)
  return [Math.min(...all), Math.max(...all)]
}

describe('the jar of pens', () => {
  it('stands on the shelf, within its place in the row', () => {
    const [low, high] = reach(1)
    expect(low).toBeCloseTo(0)
    expect(high).toBeLessThanOrEqual(JAR.high)
    const [left, right] = reach(0)
    expect(left).toBeGreaterThan(-JAR.wide / 2 - 1)
    expect(right).toBeLessThan(JAR.wide / 2 + 1)
  })

  it('is no more than a phone can draw beside the books', () => {
    expect(mesh.corners.length / 3).toBeLessThan(9000)
    for (const n of mesh.data) expect(Number.isFinite(n)).toBe(true)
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
