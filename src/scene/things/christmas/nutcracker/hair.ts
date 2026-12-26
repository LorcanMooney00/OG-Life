import type { Mesh, Point } from '../../../geometry'
import { add } from '../../shapes'
import { skin } from '../globe/forms'
import { carved, type Carved } from './carved'
import { HEAD } from './painted'

/** From under his mouth down over his collar, longest in the middle. */
const beard: Carved = {
  ...{ locks: 9, rows: 12, deep: 1.4 },
  sway: (down) => 0.5 * Math.sin(down * 5.2 + 0.4),
  at: (across, down, out, own) => {
    const s = across * 2 - 1
    const wide = 20.6 - 0.4 * Math.sin(Math.PI * down) - 11.4 * down ** 1.7
    // Around his chin at first, and then before his chest.
    const chin = Math.sqrt(HEAD ** 2 - (s * wide) ** 2)
    const back = chin + (31 - chin) * Math.min(1, down * 1.3)
    const thick = 9 * Math.sin(Math.PI * (0.06 + 0.94 * down) ** 0.75) ** 0.6
    const round = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 5))
    const long = 39 + 5 * own - 21 * s * s
    const high = 211.5 + 7 * s ** 4 - long * down
    return [s * wide, high, back + (thick + out) * round]
  },
}

/** A thick roll beside his face, from under the hat to his collar. */
const side = (way: number): Carved => ({
  ...{ locks: 8, rows: 10, deep: 1.3 },
  sway: (down) => 0.7 * way * Math.sin(down * 5.4 + 0.6),
  at: (across, down, out, own) => {
    const u = way > 0 ? across : 1 - across
    // From where it lies against his cheek, by the front, to behind his ear.
    const turn = -1.05 + 3.3 * u
    const end = Math.sqrt(Math.max(0, 1 - down ** 7))
    const full =
      (1.4 + 7.6 * Math.sin(Math.PI * down ** 0.95) ** 0.7 + out) * end
    const x = 24.6 + full * Math.sin(turn)
    const z = 3 + (8 * end + full) * Math.cos(turn)
    return [way * x, 253 - (45 + 5 * own) * down, z]
  },
})

/** Combed out to one side from under his nose, and up again at the tip. */
function whisker(mesh: Mesh, way: number) {
  const thick = (t: number) =>
    0.15 + 3.5 * Math.sin(Math.PI * (0.12 + 0.88 * t) ** 0.62) ** 0.8
  const spot = (u: number, t: number): Point => {
    const a = u * Math.PI * 2 * way
    const r = thick(t) * (1 + 0.1 * Math.cos(a * 3))
    const [up, out] = [r * Math.cos(a), 0.9 * r * Math.sin(a)]
    const dip = 3.6 * Math.sin(Math.PI * Math.min(1, t * 1.2))
    const y = 221.4 - dip + 6.4 * t ** 3 + up
    return [way * (18.6 * t - 0.6), y, 28.8 - 6.6 * t * t + out]
  }
  const open = (u: number) => 0.6 + 0.4 * Math.cos(u * Math.PI * 2)
  add(mesh, (m) => skin(m, [10, 10], spot, open), { tone: 'snow1' })
}

/** The plume on his hat, which stands on `foot`. */
export function plume(mesh: Mesh, [x, y, z]: Point) {
  carved(mesh, {
    ...{ locks: 5, rows: 9, deep: 0.7 },
    sway: (down) => 0.9 * down,
    at: (across, down, out) => {
      const turn = (across * 2 - 1) * 2
      const up = 1 - down
      const r = 6.2 * Math.sin(Math.PI * (0.1 + 0.9 * up) ** 0.86) ** 0.8 + out
      const lean = 3 * up * up
      const wide = r * Math.min(1, down * 6)
      return [
        x + Math.sin(turn) * wide,
        y + 30 * up,
        z + lean + Math.cos(turn) * wide,
      ]
    },
  })
}

export function hair(mesh: Mesh) {
  carved(mesh, beard)
  for (const way of [-1, 1]) {
    carved(mesh, side(way))
    whisker(mesh, way)
  }
}
