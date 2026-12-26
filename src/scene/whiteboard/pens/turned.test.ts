import { describe, expect, it } from 'vitest'
import { Mesh, STRIDE } from '../../geometry'
import { smooth, turned } from './turned'

describe('the side of something round', () => {
  it('has a round corner within a sharp one', () => {
    const line = smooth([
      [0, 0],
      [0, 5, 2],
      [10, 5],
    ])
    expect(line[0]).toEqual([0, 0])
    expect(line.at(-1)).toEqual([10, 5])
    expect(line[1]).toEqual([0, 3])
    expect(line.at(-2)).toEqual([2, 5])
    for (const [x, y] of line.slice(2, -2)) {
      expect(x).toBeGreaterThan(0)
      expect(y).toBeLessThan(5)
    }
  })

  it('has a sharp corner twice, and one that is none only once', () => {
    const line = smooth([
      [0, 5],
      [4, 5],
      [10, 5],
      [10, 2],
    ])
    expect(line).toHaveLength(5)
    expect(line[2]).toEqual(line[3])
  })
})

it('turns it so that it faces outwards all the way round', () => {
  const mesh = turned(
    new Mesh(),
    [
      [0, 5],
      [10, 5],
    ],
    () => [0, 0, 1],
  )
  for (let i = 0; i < mesh.data.length; i += STRIDE) {
    const [, y, z, a, b, c] = mesh.data.slice(i)
    expect(Math.hypot(y, z)).toBeCloseTo(5)
    expect(a).toBeCloseTo(0)
    expect(b * y + c * z).toBeCloseTo(5)
  }
})
