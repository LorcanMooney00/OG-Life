import { expect, it } from 'vitest'
import { Mesh, STRIDE } from '../../geometry'
import { cap } from './cap'
import { plastic } from './plastic'

it('counts ridges under its clip, but never in its mouth, which stays dark from afar', () => {
  const mesh = new Mesh()
  cap(mesh, 'blue', { at: 0, turn: 0.2, isHollow: true })
  const { data } = mesh
  const [, none] = plastic('blue')
  const [mouth, shade]: [number[], number[]] = [[], []]
  for (let i = 0; i < data.length; i += STRIDE) {
    const [x, y, z, , up, out, , ridge, open] = data.slice(i, i + STRIDE)
    const far = Math.hypot(y, z)
    // In there it faces the middle.
    if (x < 14 && far < 6 && y * up + z * out < -0.1) mouth.push(ridge)
    if (x > 5 && far < 6.8 && y * up + z * out > 0.1 && open < 0.5)
      shade.push(ridge)
  }
  // There are some of both.
  expect(Math.min(mouth.length, shade.length)).toBeGreaterThan(9)
  for (const ridge of mouth) expect(ridge).toBe(none)
  for (const ridge of shade) expect(ridge).toBeLessThan(none - 1)
})
