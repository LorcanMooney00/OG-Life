import { describe, expect, test } from 'vitest'
import { placesOf } from './outline'
import { ROWS } from './satin'
import { seenAt, SPAN } from './sections'
import { FRAME, RAIL, SKIRTING, SOFT } from './wainscot'

const [rail, skirting, frame] = [RAIL, SKIRTING, FRAME].map((outline) =>
  placesOf(outline, SOFT),
)

describe('the picture of the mouldings', () => {
  test('has all of each one that is not flat', () => {
    for (const { outline, from } of ROWS) {
      const across = outline.map(([a]) => a)
      // Of the skirting it leaves out most of the plain board at the foot.
      if (outline !== SKIRTING) expect(from).toBeLessThan(across[0])
      expect(from).toBeLessThan(across[1])
      expect(from + SPAN).toBeGreaterThan(across.at(-1)!)
    }
  })

  test('goes on evenly from the boards to the next moulding', () => {
    const [face, front] = [FRAME[0][1], [0, 1]]
    for (const [places, across] of [
      [rail, RAIL[0][0]],
      [skirting, SKIRTING.at(-1)![0]],
      [frame, FRAME[0][0]],
    ] as const) {
      const [a, b, open, out] = seenAt(places, across)
      expect([a, b]).toEqual(front)
      // A step of less than this is lost in the grain of the picture.
      expect(open).toBeGreaterThan(0.96)
      expect(out).toBeCloseTo(face)
    }
  })

  test('knows how far out the middle of a field is, however far in', () => {
    const [inside, out] = FRAME.at(-1)!
    for (const further of [1, 10, 300])
      expect(seenAt(frame, inside + further)).toEqual([0, 1, 1, out])
  })

  test('has light on the upper side of the nose and shade under it', () => {
    // Up is across for a rail, and the lamp stands over it.
    expect(seenAt(rail, -11)[0]).toBeGreaterThan(0.4)
    expect(seenAt(rail, -21)[0]).toBeLessThan(-0.4)
    // The hollow below is less open than the nose.
    expect(seenAt(rail, -26)[2]).toBeLessThan(seenAt(rail, -14)[2])
  })
})
