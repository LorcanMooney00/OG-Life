import { green } from './colours'
import { RIM, wideAt, wobble } from './mug'
import { around, skin, type Outline } from './skin'
import type { Stuff } from './stuff'

/** How far down the glaze ran, all the way round. */
function ran(turn: number) {
  const run = (at: number, wide: number, long: number) =>
    long * Math.exp(-(((turn - at) / wide) ** 4))
  return (
    73 +
    1.4 * Math.sin(turn * 3 + 1) +
    0.8 * Math.sin(turn * 7 + 2) -
    run(-0.86, 0.12, 5) -
    run(-0.2, 0.15, 10) -
    run(0.13, 0.12, 4) -
    run(0.62, 0.14, 7)
  )
}

/** How far up from its lower edge to the rim each row is, and how thick it is there. */
const up: [t: number, thick: number][] = [
  [0, 0],
  [0.05, 1.1],
  [0.16, 1.3],
  [0.42, 0.9],
  [1, 0.8],
]
/** And from there over the rim: how far out, and how high. */
const over: Outline = [
  [35.8, RIM - 0.2],
  [35, RIM + 0.8],
  [33.8, RIM + 0.9],
  [32.7, RIM - 0.2],
  [32.2, RIM - 5],
]

/** The rim of the mug, dipped in green glaze that ran down a little. */
export function glaze({ tones }: Stuff) {
  const at = (u: number, row: number) => {
    // From the back round to the back, with more spots where one sees them.
    const s = u * 2 - 1
    const turn = s * (1.2 + (Math.PI - 1.2) * s * s) - 0.3 * (1 - s * s)
    let [r, y] = over[Math.max(0, row - up.length)]
    if (row < up.length) {
      const [t, thick] = up[row]
      const low = ran(turn)
      y = low + (RIM - 2 - low) * t
      r = wideAt(y) + thick
    }
    return around(turn, r * wobble(turn), y)
  }
  skin(tones, [80, up.length + over.length - 1], at, (u, row) => {
    // It is paler where it is thin: over the rim, and at its lower edge.
    const thin = row > 5 && row < 8 ? 0.62 : row === 0 ? 0.3 : 0
    const cloud = Math.sin(u * Math.PI * 14) + Math.sin(u * Math.PI * 6 + row)
    return [green(0.24 + 0.08 * cloud + thin), row > 8 ? 0.5 : 1]
  })
}
