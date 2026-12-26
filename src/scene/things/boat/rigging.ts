import type { Mesh, Point } from '../../geometry'
import { add, tube } from '../shapes'
import { hullAt } from './lines'
import type { Sail } from './sail'
import { boom, bowsprit, gaff, mast, on } from './spars'

const beside = ([x, y, z]: Point, dx: number, dy: number, dz = 0): Point => [
  x + dx,
  y + dy,
  z + dz,
]

/** Its foot is laced to the boom, and its head to the gaff. */
export const mainsail: Sail = {
  corners: [
    beside(on(mast, 0.125), -3.4, 1.6),
    beside(on(boom, 0.96), 0, 2.4),
    beside(on(gaff, 0.95), -1, -2),
    beside(on(gaff, 0.03), -2, -2.4),
  ],
  ...{ belly: [0.02, 0.21], foot: 0, cloths: 7, head: 1 },
}
export const jib: Sail = {
  corners: [
    beside(on(bowsprit, 0.94), 0, 3.4),
    [30, 101, 17],
    beside(on(mast, 0.86), 3, 0),
    beside(on(mast, 0.86), 3, 0),
  ],
  ...{ belly: [0.11, 0.24], foot: 4, cloths: 6, head: 0 },
}

/** Where the lines from the mast are tied to this side of the hull. */
export const shrouds: Point[] = [16, 6].map((x) => {
  const [, y, z] = hullAt((x + 86) / 159, 0)
  return [x, y + 1.4, z + 0.8]
})

/** The lines that hold the mast, the spars and the sails. */
export function stays(mesh: Mesh) {
  const held = on(mast, 0.74)
  const lines: [Point, Point][] = [
    [on(bowsprit, 0.97), on(mast, 0.9)],
    [on(bowsprit, 0.97), [60, 60, 0]],
    // From the mast to the rail, on this side and on the other.
    ...shrouds.map((end): [Point, Point] => [held, end]),
    [held, [16, 77, -26]],
    // What the gaff hangs from, and what holds the boom.
    [on(mast, 0.96), on(gaff, 0.6)],
    [on(mast, 0.91), on(gaff, 0.32)],
    [on(boom, 0.9), [-74, 82, 6]],
  ]
  for (const line of lines) tube(mesh, line, 0.5, 4)
}

/** The wooden hoops that the sail goes up the mast on. */
export function hoops(mesh: Mesh) {
  const ring: [number, number][] = [
    [3.3, -0.7],
    [4.1, 0],
    [3.3, 0.7],
  ]
  for (let i = 0; i < 7; i++) {
    const [x, y, z] = on(mast, 0.155 + i * 0.072)
    mesh.lathe(ring, x - 0.6, y, z, 10)
  }
}

/** A small flag at the top of the mast. */
export function pennant(mesh: Mesh) {
  const [x, y, z] = on(mast, 0.985)
  add(
    mesh,
    (m) =>
      m.grid(8, 2, (u, v) => {
        const wave = Math.sin(u * 5.6) * u
        const half = 3.8 * (1 - 0.82 * u)
        return [
          [
            x - 1 - 20 * u,
            y - 3 + (0.5 - v) * 2 * half - 2 * u,
            z + 6 * u + 2.6 * wave,
          ],
          [Math.cos(u * 5.6) * 0.8, 0.1, 1],
          0,
          0,
        ]
      }),
    { tone: 'ruby' },
  )
}
