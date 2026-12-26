import type { Tone } from '../../bricks/palette'
import { STRIDE, type Mesh, type Point } from '../../geometry'
import { add, tube } from '../shapes'
import { depthOf, hullAt, hullFaces } from './lines'

const COLUMNS = 36
/** How high the water would come, and the pale stripe above that. */
export const WATER = 53
export const STRIPE = 56.4
/** How wide a plank is, as a part of the way down to the keel. */
const PLANK = 0.094
/** Varnish makes pine glow, and there is no paler wood in the picture of it. */
export const VARNISH = 3.6
/** From one edge of a plank to the other: how much light gets there, and how far it is
 * rounded. */
const across: [at: number, open: number, lean: number][] = [
  [0, 0.1, -0.5],
  [0.13, 1, -0.12],
  [0.87, 1, 0.12],
  [1, 0.1, 0.5],
]
/** Where in the picture of the wood each of them is from, so that no two are alike. */
const cut = [0.43, 0.66, 0.35, 0.6, 0.27, 0.53, 0.875, 0.41, 0.64, 0.5]
/** How fine the grain is, along a plank and across. */
export const GRAIN = [250, 130]

/** The planks, from the rail down to where the paint covers them. */
export function planks(mesh: Mesh) {
  cut.forEach((from, i) =>
    mesh.grid(COLUMNS, across.length - 1, (u, v) => {
      const [on, open, lean] = across[Math.round(v * (across.length - 1))]
      const s = Math.min(depthOf(u, WATER + 1), (i + on) * PLANK)
      const at = hullAt(u, s)
      const [p, q, r] = hullFaces(u, s)
      return [
        at,
        [p, q - lean, r],
        at[0] / GRAIN[0] + i * 0.37,
        from + (on * 4) / GRAIN[1],
        open * VARNISH,
      ]
    }),
  )
}

/** Something along the hull, that far down from its rail and out from its side. */
const along = (down: number, out: number, steps: number, side = 1) =>
  Array.from({ length: steps + 1 }, (_, i): Point => {
    const [x, y, z] = hullAt(i / steps, 0)
    return [x, y - down, side * (z + out)]
  })

/** The rail on top of the planks, on this side and the other. */
export function rail(mesh: Mesh) {
  for (const side of [1, -1]) {
    const start = mesh.data.length
    tube(mesh, along(-0.4, 0.2, 30, side), 1.7, 6)
    const { data } = mesh
    for (let i = start; i < data.length; i += STRIDE) {
      data[i + 6] = data[i] / GRAIN[0]
      data[i + 7] = 0.6 + data[i + 7] * 0.02
      data[i + 8] = VARNISH
    }
  }
}

/** Paint on the hull between two heights, or down to the keel. */
export function paint(mesh: Mesh, from: number, to: number, tone: Tone) {
  const rows = from - to > 5 ? 11 : 1
  add(
    mesh,
    (m) =>
      m.grid(COLUMNS, rows, (u, v) => {
        const [s0, s1] = [depthOf(u, from), depthOf(u, to)]
        const s = s0 + (s1 - s0) * v
        const way = hullFaces(u, s)
        const at = hullAt(u, s).map((n, i) => n + way[i] * 0.3) as Point
        return [at, way, 0, 0, rows > 1 ? 1 - 0.55 * v : 1]
      }),
    { tone },
  )
}

/** A thin line of gold leaf under the rail. */
export const gilding = (mesh: Mesh) =>
  add(
    mesh,
    (m) =>
      m.grid(COLUMNS, 1, (u, v) => {
        const s = 0.086 + 0.019 * v
        const way = hullFaces(u, s)
        const at = hullAt(u, s).map((n, i) => n + way[i] * 0.35) as Point
        return [at, way, 0, 0, 1.2]
      }),
    { tone: 'gold0' },
  )
