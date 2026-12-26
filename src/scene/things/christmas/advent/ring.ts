import type { Mesh, Point } from '../../../geometry'
import { curve } from '../../shapes'
import { chance } from '../fir'
import { DARK, dress, type Candles } from './needles'
import { dot, onRing } from './round'

/** How far each sprig goes round. */
const LONG = 38
/** Sprigs side by side around the ring: which way they lean, and how many there are. */
const rows: [lean: number, count: number][] = [
  [-38, 18],
  [-8, 21],
  [22, 21],
  [54, 19],
  [88, 17],
  [122, 15],
  [152, 13],
]
/** Which way the reader is, who looks down on it from the right. */
const READER = [0.26, 0.16, 0.95]

/** Dense fir that lies on something, with candles in it. Its sprigs lie over each other, all
 * with their tips the same way round. */
export function ring(mesh: Mesh, candles: Candles) {
  rows.forEach(([lean, count], row) => {
    for (let i = 0; i < count; i++) {
      const luck = chance(i, row + 40)
      const start = ((i + row * 0.41 + 0.4 * luck) / count) * 360
      const long = LONG * (0.85 + 0.3 * chance(i, row + 50))
      const [x, y, z] = onRing(start + long / 2, lean)
      const wide = Math.hypot(x, z)
      const c = Math.cos((lean / 180) * Math.PI)
      const s = Math.sin((lean / 180) * Math.PI)
      if (dot([(x / wide) * c, s, (z / wide) * c], READER) < -0.3 || y < 0)
        continue
      const line = [0, 0.35, 0.7, 1].map((t) =>
        onRing(start + t * long, lean, 0.85 + t ** 1.4 * (0.3 + 0.45 * luck)),
      )
      dress(mesh, curve(line, 2), candles, row * 40 + i)
    }
  })
  core(mesh)
}

/** What is dark inside, or one would look right through it. */
function core(mesh: Mesh) {
  // It faces down, where there is nothing that could shine in it.
  const facing: Point = [0, -0.6, 0.8]
  mesh.grid(40, 5, (u, v) => {
    const spot = onRing(u * 360, -50 + v * 250)
    return [spot, facing, DARK, 0.5, 0.3]
  })
}
