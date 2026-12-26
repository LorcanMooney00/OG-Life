import { expect, it } from 'vitest'
import type { Place } from './place'
import { stillAt } from './still'

const place = (scale: number): Place => ({
  spot: { left: -700, top: 64, width: 1829, height: 780 },
  writing: { left: 30, top: 30, right: 1800, bottom: 700 },
  middle: 422,
  pens: { green: 914 },
  scale,
})
const SCREEN: [number, number] = [390, 844]
/** How large something looks, by how far it is from the eye. */
const eye = 2.3 * 844
const k = 390 / 372

it('puts all of it around the middle of the screen, where the reader looks', () => {
  const at = stillAt(place(1), SCREEN)
  expect(at).toMatchObject({ left: '-700px', top: '64px' })
  expect(at).toMatchObject({ wide: '1829px', high: '780px' })
  expect(at.middle).toBe('895px 358px')
})
it('has the wall go past a little slower than the board, and the pens faster', () => {
  const at = stillAt(place(1), SCREEN)
  expect(+at['wall-is']).toBeCloseTo(eye / (eye + 30 * k), 6)
  expect(+at['board-is']).toBe(1)
  expect(+at['pens-are']).toBeCloseTo(eye / (eye - 24), 6)
})
it('makes all of it smaller for whoever steps back', () => {
  const at = stillAt(place(0.93), SCREEN)
  expect(at['board-is']).toBe('0.93')
  expect(+at['wall-is']).toBeCloseTo(eye / (eye / 0.93 + 30 * k), 6)
})
it('leaves out a pen that nothing is written with', () => {
  const { green, blue } = stillAt(place(1), SCREEN)
  expect([green, blue]).toEqual(['914px', ''])
})
