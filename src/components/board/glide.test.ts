import { afterEach, expect, it } from 'vitest'
import { seenAs, setMover } from './glide'
import type { Mover } from './mover'

afterEach(() => setMover())

/** Something with that around it, whatever else is further out. */
const inside = (around?: string) =>
  ({
    closest: () =>
      around ? { matches: (what: string) => what === around } : null,
  }) as unknown as Element

it('knows how large something is seen, on the board and off it', () => {
  expect(seenAs(inside('.board'))).toBe(1)
  setMover({ zoom: 2, scale: 0.9 } as Mover)
  expect(seenAs(inside('.board'))).toBe(1.8)
  // A slip that opens from there lies on top of everything, and is never any larger.
  expect(seenAs(inside('dialog'))).toBe(1)
  expect(seenAs(inside())).toBe(1)
})
