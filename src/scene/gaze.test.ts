import { expect, it } from 'vitest'
import { Gaze } from './gaze'

/** Goes on until it is there, picture by picture, and says where it was in each of them. */
function go(gaze: Gaze, still = false) {
  const seen: Pick<Gaze, 'at' | 'off' | 'size'>[] = []
  let isMoving = true
  while (isMoving && seen.length < 400) {
    isMoving = gaze.step(16, still)
    const { at, off, size } = gaze
    seen.push({ at, off, size })
  }
  return seen
}

it('glides to where the reader looks, and is there', () => {
  const gaze = new Gaze()
  gaze.to([1, 0])
  const seen = go(gaze)
  expect(gaze.at).toEqual([1, 0])
  const across = seen.map(({ at }) => at[0])
  expect(across).toEqual([...across].sort((a, b) => a - b))
  expect(across[0]).toBeCloseTo(1 - Math.exp(-16 / 110))
})
it('stays as large as somebody has it, and where', () => {
  const gaze = new Gaze()
  const left = { at: [0.2, 1], off: [30, -80], size: 0.5 } as const
  gaze.hold(left)
  expect(gaze.isFree).toBe(true)
  expect(go(gaze)).toHaveLength(1)
  expect(gaze).toMatchObject(left)
})
it('stays at the same spot of furniture that has another size by now', () => {
  const gaze = new Gaze()
  gaze.fit(1.2)
  gaze.hold({ at: [0.2, 1], off: [30, -80], size: 0.5 })
  gaze.fit(1.2)
  expect(gaze.off).toEqual([30, -80])
  gaze.fit(0.6)
  expect(gaze).toMatchObject({ at: [0.2, 1], off: [15, -40], size: 0.5 })
})
it('makes up for what it is off by on the way somewhere, without a jump', () => {
  const gaze = new Gaze()
  gaze.hold({ at: [0.2, 1], off: [30, -80], size: 0.5 })
  gaze.to([0, 0])
  expect(gaze).toMatchObject({ off: [30, -80], size: 0.5, isFree: false })
  const seen = go(gaze)
  expect(gaze).toMatchObject({ at: [0, 0], off: [0, 0], size: 1 })
  let was = { off: [30, -80] as readonly [number, number], size: 0.5 }
  for (const is of seen) {
    expect(Math.abs(is.off[1])).toBeLessThanOrEqual(Math.abs(was.off[1]))
    expect(is.size).toBeGreaterThanOrEqual(was.size)
    // The first of them is no larger a step than of any other glide.
    expect(is.size / was.size).toBeLessThan(1.12)
    was = is
  }
})
it('does so as well while a finger has it', () => {
  const gaze = new Gaze()
  gaze.hold({ at: [0, 0], off: [12, 0], size: 1.05 })
  gaze.to([0.1, 0], { held: true })
  expect(gaze.at).toEqual([0.1, 0])
  expect(gaze.step(16, false)).toBe(true)
  expect(gaze.off[0]).toBeLessThan(12)
  go(gaze)
  expect(gaze).toMatchObject({ at: [0.1, 0], off: [0, 0], size: 1 })
})
it('is there at once for a reader who wants nothing to move', () => {
  const gaze = new Gaze()
  gaze.hold({ at: [0, 0], off: [12, 0], size: 0.4 })
  gaze.to([1, 2])
  expect(gaze.step(16, true)).toBe(false)
  expect(gaze).toMatchObject({ at: [1, 2], off: [0, 0], size: 1 })
})
