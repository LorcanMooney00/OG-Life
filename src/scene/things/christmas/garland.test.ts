import { describe, expect, it } from 'vitest'
import { buildBookcase } from '../../bookcase'
import type { Renderer } from '../../renderer'
import { viewFrom } from '../../view'
import { along, standing, walk } from '../../walk'
import { ends, hooks, shortSwags, swags } from './garland'

const spans = [swags(0), swags(1), shortSwags]
const bunches = [0, 1, 2].map(hooks)

describe('the garland', () => {
  it.each([
    [390, 844],
    [320, 568],
    [412, 915],
    [844, 390],
    [820, 1180],
    [1280, 800],
    [1440, 900],
    [2560, 1300],
  ])('ends on the last upright, on %i by %i', (width, height) => {
    const eye = 2.3 * Math.max(height, width * 0.62)
    const renderer = { width, height, eye, solid: () => {} }
    const room = buildBookcase(renderer as unknown as Renderer)
    const { k, end } = room
    const tails = ends(room)
    expect(tails).toHaveLength(3)
    for (const { at } of tails) {
      expect(at[0]).toBeGreaterThan(end - 38 * k)
      expect(at[0]).toBeLessThan(end)
    }
    const hung = bunches.flatMap((places) => places(room))
    for (const { at } of hung) expect(at[0]).toBeLessThan(end)
    // None of it is much finer or coarser than what hangs next to it.
    const [{ larger: usual = 1 }] = tails
    const all = spans.flatMap((places) => places(room))
    for (const { larger = 1 } of all) {
      expect(larger / usual).toBeGreaterThan(0.6)
      expect(larger / usual).toBeLessThan(1.45)
    }

    // Whoever turns from the far left never gets to see where it begins.
    const begins = Math.min(...hung.map(({ at }) => at[0]))
    const spot = { left: 20, top: 77, width: 1050, height: 868 }
    const board = standing(room, [width, height, eye], spot, 140)
    for (let t = 0; t <= 1; t += 0.02) {
      const gazed = viewFrom(room, [along(t) - 1, 0])
      const [x, , z] = walk(board, eye, t).map((n, i) => n + gazed[i])
      expect(begins).toBeLessThan((-width / 2) * (1 - z / eye) - x)
    }
  })
})
