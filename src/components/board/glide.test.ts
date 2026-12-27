import { afterEach, expect, it, vi } from 'vitest'
import { raise, seenAs, setMover } from './glide'
import type { Mover } from './mover'

vi.mock('../../lib/keyboard', () => ({ behindKeyboard: () => 28 }))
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

it('goes up by what the keyboard hides, but not while it is on another way', () => {
  const push = vi.fn()
  const raised = (hung: Partial<Mover>) => {
    setMover({ push, zoom: 1, goal: 1, ...hung } as unknown as Mover)
    return [raise(inside('.board')), push.mock.calls.splice(0).length]
  }
  expect(raised({ isMoving: false })).toEqual([true, 1])
  // It would go further than what is hidden once it is there.
  expect(raised({ isMoving: true })).toEqual([false, 0])
  // Whoever walks up to the line goes on to there.
  expect(raised({ isMoving: true, zoom: 1.8, goal: 1.2 })).toEqual([true, 1])
})
