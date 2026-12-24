import { expect, it } from 'vitest'
import { place } from '../geometry'
import { thrown } from './aloft'
import { EVENING, lampWay } from './lamp'

const lamp = lampWay(EVENING)
const volume = {
  ...{ width: 300, height: 600, thick: 26, open: 0 },
  ...{ board: 6, lip: 9, near: 1 },
}
const desk = place([0, 0, -32], 1, 0, -27, 5.5)
const from = (height: number, turn: number) =>
  thrown(volume, place([0, 0, height], 1, turn, -27, 5.5), desk, lamp)

// On its way down a book turns past the lamp, which then sees only its edge.
it('gives a book a shadow whichever way it is turned', () => {
  for (let turn = 90; turn >= 0; turn -= 0.5) {
    const all = from(turn * 10, turn)
    expect(all.every(Number.isFinite)).toBe(true)
    const [across, up] = all.slice(8, 10)
    expect(across).toBeGreaterThan(10)
    expect(up).toBeGreaterThan(200)
  }
})

it('brings the shadow in from the lower right as the book comes down', () => {
  const away = [600, 300, 100, 0].map((height) => {
    const all = from(height, 0)
    /** How far the middle of the shadow is from the middle of the desk. */
    const off = (i: number) => all[i + 2] * 32 - all[i + 3]
    return [off(0), -off(4)]
  })
  for (const [i, [right, down]] of away.entries()) {
    expect(right).toBeGreaterThan(0)
    expect(down).toBeGreaterThan(0)
    if (!i) continue
    expect(right).toBeLessThan(away[i - 1][0])
    expect(down).toBeLessThan(away[i - 1][1])
  }
})
