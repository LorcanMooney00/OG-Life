import { mix } from '../../easing'
import { place, type Mesh, type Point } from '../../geometry'
import { PIVOT } from './aim'
import { turned, type Outline } from './turned'

/** How far to the side its arms are, how far down it goes, and where they bend. */
const ASIDE = 23.4
const DOWN = 29
const BEND = 8
/** Half as wide as the strap is that it is made of, and half as thick. */
const [WIDE, THICK] = [5, 1.7]
/** Around that strap, with worn edges. */
const around: [across: number, out: number, p: number, q: number][] = [
  [-1, -0.6, -1, -0.3],
  [-1, 0.6, -1, 0.3],
  [-0.8, 1, -0.4, 1],
  [0.8, 1, 0.4, 1],
  [1, 0.6, 1, 0.3],
  [1, -0.6, 1, -0.3],
  [0.8, -1, 0.4, -1],
  [-0.8, -1, -0.4, -1],
  [-1, -0.6, -1, -0.3],
]

/** Down one side of the tube, under it, and up on the other. */
function strap(mesh: Mesh) {
  const steps = 22
  const at = (t: number): Point => {
    if (t < 0.12) return [0, mix(PIVOT + 5, PIVOT - BEND, t / 0.12), ASIDE]
    if (t > 0.88)
      return [0, mix(PIVOT - BEND, PIVOT + 5, (t - 0.88) / 0.12), -ASIDE]
    const a = ((t - 0.12) / 0.76) * Math.PI
    return [0, PIVOT - BEND - (DOWN - BEND) * Math.sin(a), ASIDE * Math.cos(a)]
  }
  mesh.grid(around.length - 1, steps, (u, v) => {
    const [across, out, p, q] = around[Math.round(u * (around.length - 1))]
    const [, y, z] = at(v)
    const [, y0, z0] = at(Math.max(0, v - 0.01))
    const [, y1, z1] = at(Math.min(1, v + 0.01))
    const long = Math.hypot(y1 - y0, z1 - z0)
    // Away from the tube.
    const [up, far] = [(z1 - z0) / long, (y0 - y1) / long]
    const wide = WIDE * mix(0.86, 1, Math.abs(v - 0.5) * 2)
    return [
      [wide * across, y + up * out * THICK, z + far * out * THICK],
      [p, up * q, far * q],
      ...([(y + z) / 150, across / 12] as const),
    ]
  })
}

/** What it turns on, with a knob to hold it still. */
const knob: Outline = [
  [6.4, 21],
  [6.4, 25.8],
  [6.4, 25.8, 0.5],
  [8, 26, 0.6],
  [9, 27.2],
  [9.2, 28.8],
  [9, 30.4],
  [8, 31.6],
  [6.8, 31.8],
  [6, 31.2, 0.3],
  [5.2, 31.4, 0.3],
  [4.4, 32.6],
  [2.6, 33.6],
  [0, 34],
]
/** From the fork down to the plate that it stands on. The tube keeps the lamp off it, so it
 * has more of the light that the plate throws back. */
const stem: Outline = [
  [5.4, PIVOT - DOWN - THICK, 2],
  [7, PIVOT - DOWN - 2.4, 2.4],
  [7.6, PIVOT - DOWN - 3.6, 2.8],
  [6.4, PIVOT - DOWN - 4.8, 2],
  [4, PIVOT - DOWN - 5.6, 1],
  [3.8, PIVOT - DOWN - 7, 1.4],
  [5.4, PIVOT - DOWN - 8.6, 2.6],
  [9.6, PIVOT - DOWN - 10, 1],
]

export function fork(mesh: Mesh) {
  strap(mesh)
  turned(mesh, stem, { steps: 20 })
  turned(mesh, knob, { to: place([0, PIVOT, 0], 1, 0, 90) })
}
