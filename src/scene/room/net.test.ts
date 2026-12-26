import { expect, test } from 'vitest'
import { Mesh, STRIDE } from '../geometry'
import { lines, net } from './net'

test('the lines go from place to place, in as many equal steps as asked for', () => {
  const all = lines([-100, 4], [0, 2], [50], [60])
  expect(all).toEqual([-100, -75, -50, -25, 0, 25, 50, 60])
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
