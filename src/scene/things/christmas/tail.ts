import { Mesh, type Point } from '../../geometry'
import { BRICK } from '../../kinds'
import { curve, type Part } from '../shapes'
import { twig } from './fir'
import { lights } from './lights'

/** From the side that the garland comes from, over the last nail, and down. It lies on
 * the wood, behind the baubles that hang from the same nail. */
const line = curve(
  [
    [-15, -8, -13],
    [1, 2, -9],
    [8, -17, -8],
    [6, -40, -8],
    [4, -63, -7],
    [5, -87, -8],
    [3, -112, -10],
  ],
  4,
)
/** How far forward its lights are: before its needles, or some would cross them. And how far
 * that is from the middle of it. */
const BEFORE = 15
const OUT = 23
const STRANDS = 4

/** They wind round each other, and each ends a little sooner than the one before. */
function strand(n: number): Point[] {
  const last = Math.round((line.length - 1) * (1 - 0.12 * n))
  return line.slice(0, last + 1).map(([x, y, z], i) => {
    const t = i / last
    const loose = 5.5 * Math.sin(Math.PI * (0.12 + 0.72 * t))
    const turn = t * 7 + 0.6 + (n / STRANDS) * Math.PI * 2
    return [x + loose * Math.sin(turn), y, z + loose * Math.cos(turn)]
  })
}

/** How a garland ends: the rest of it hangs down from the last nail. */
export function tail(): Part[] {
  const fir = new Mesh()
  for (let n = 0; n < STRANDS; n++) {
    const along = strand(n)
    twig(fir, along, { long: 15, count: along.length * 8, seed: 40 + n })
  }
  // Around those baubles, and not on them.
  const spots = [
    [12, 2],
    [13, -66],
    [-6, -76],
    [10, -90],
    [-3, -102],
    [4, -115],
  ].map(([x, y]): Point => [x, y, BEFORE])
  return [
    { mesh: fir, kind: BRICK, art: 'tones' },
    lights(spots, { size: 19, heart: 0.1, before: OUT }),
  ]
}
