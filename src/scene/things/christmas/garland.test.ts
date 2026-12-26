import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildBookcase } from '../../bookcase'
import { place } from '../../geometry'
import type { Picture, Renderer } from '../../renderer'
import { viewFrom } from '../../view'
import { Things } from '../things'
import { ends, hooks, shortSwags, swags } from './garland'

vi.mock('./globe/colours', async (real) => ({
  ...(await real<object>()),
  globeArt: () => null,
}))
vi.mock('./globe/plaque', async (real) => ({
  ...(await real<object>()),
  plaqueArt: () => null,
}))

beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 20) }))
afterEach(() => void vi.useRealTimers())

const spans = [swags(0), swags(1), shortSwags]
const bunches = [0, 1, 2].map(hooks)

const setUp = (width: number, height: number) => {
  const eye = 2.3 * Math.max(height, width * 0.62)
  const renderer = {
    ...{ width, height, eye, solid: () => {}, picture: () => ({}) },
    saved: (name: string) => name,
  } as unknown as Renderer
  return { renderer, room: buildBookcase(renderer) }
}
/** So much further than it goes the shelf gives, for whoever pulls it. */
const GIVES = 1 / 12

describe('the garland', () => {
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

  it.each(screens)(
    'hangs down from both last uprights, on %i by %i',
    (...screen) => {
      const { room } = setUp(...(screen as [number, number]))
      const { k, end } = room
      const tails = ends(room)
      const [left, right] = [-1, 1].map((way) =>
        tails.filter(({ at }) => at[0] * way > 0),
      )
      expect(right).toHaveLength(3)
      for (const { at, mirrored } of right) {
        expect(at[0]).toBeGreaterThan(end - 38 * k)
        expect(at[0]).toBeLessThan(end + 10 * k)
        // In front of the upright, whose front is there.
        expect(at[2]).toBeGreaterThan(44 * k)
        expect(mirrored).toBe(false)
      }
      expect(left.map(({ at: [x, y, z] }) => [-x, y, z])).toEqual(
        right.map(({ at }) => at),
      )
      expect(left.every(({ mirrored }) => mirrored)).toBe(true)
      // Baubles from each last nail, and none further out.
      const last = right[0].at[0]
      const hung = bunches.flatMap((places) => places(room))
      const out = hung.map(({ at }) => Math.abs(at[0]))
      expect(Math.max(...out)).toBe(last)
      expect(out.filter((x) => x === last)).toHaveLength(6)
      // None of it is much finer or coarser than what hangs next to it.
      const usual = hung[0].larger!
      for (const { larger = 1 } of [
        ...tails,
        ...spans.flatMap((places) => places(room)),
      ]) {
        expect(larger / usual).toBeGreaterThan(0.6)
        expect(larger / usual).toBeLessThan(1.45)
      }
    },
  )

  // What is listed changes the shadows of the whole picture, wherever it is.
  it('leaves its ends out while the reader looks at the shelves', () => {
    for (const [width, height] of screens) {
      const { renderer, room } = setUp(width, height)
      const things = new Things(renderer, {} as Picture)
      things.arrange(room)
      for (const aside of [-1 - GIVES, -1, 0, 1, 1 + GIVES])
        for (const down of [-GIVES, 0, 1, 2, 2 + GIVES]) {
          const model = place(viewFrom(room, [aside, down]))
          const listed = things.items(model, {} as Picture)
          const names = listed.map(({ solid }) => String(solid))
          expect(names.filter((name) => name.startsWith('tail'))).toEqual([])
        }
    }
  })
})
