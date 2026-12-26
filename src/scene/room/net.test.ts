import { expect, test } from 'vitest'
import { Mesh, STRIDE } from '../geometry'
import { lines, net } from './net'

test('the lines go from place to place, in steps no longer than asked for', () => {
  const all = lines([-100, 30], [0, 7], [50, 1000], [60, 0])
  expect(all[0]).toBe(-100)
  expect(all.at(-1)).toBeCloseTo(60)
  expect(all).toContain(0)
  expect(all).toContain(50)
  for (let i = 1; i < all.length; i++) {
    const step = all[i] - all[i - 1]
    expect(step).toBeGreaterThan(0)
    expect(step).toBeLessThanOrEqual(all[i] <= 0 ? 30 : all[i] <= 50 ? 7 : 10)
  }
})

test('two places at one spot leave no line twice', () => {
  expect(lines([0, 10], [0, 5], [10, 0])).toEqual([0, 5, 10])
})

test('a net covers its sheet once, cut from the upper left to the lower right', () => {
  const mesh = net(new Mesh(), [0, 1, 4], [10, 20, 25], 3)
  const [data, corners] = [[...mesh.data], [...mesh.corners]]
  let all = 0
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = corners
      .slice(i, i + 3)
      .map((n) => data.slice(n * STRIDE, n * STRIDE + 3))
    all +=
      Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) /
      2
    // Its long side, which is the way that the shadows fall.
    const [x, y] = [a, b, c].reduce(
      (long, p, j, three) => {
        const q = three[(j + 1) % 3]
        const side = [q[0] - p[0], q[1] - p[1]]
        return Math.hypot(...side) > Math.hypot(...long) ? side : long
      },
      [0, 0],
    )
    expect(x * y).toBeLessThan(0)
  }
  expect(all).toBeCloseTo(4 * 15)
})
