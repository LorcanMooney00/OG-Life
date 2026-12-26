import { Mesh, type Point } from '../../geometry'
import { BRICK } from '../../shaders'
import type { Part } from '../shapes'
import { twig } from './fir'
import { NEEDLES } from './garland'
import { lights } from './lights'

/** How far down it hangs from the last nail. */
const LONG = 86
const STRANDS = 4

/** Down from the nail, each a little shorter than the one before. */
function strand(n: number): Point[] {
  const steps = 9
  const long = LONG * (1 - 0.13 * n)
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const loose = 5.5 * Math.sin(Math.PI * (0.15 + 0.7 * t))
    const turn = t * 6 + 0.6 + (n / STRANDS) * Math.PI * 2
    return [
      loose * Math.sin(turn) - 4 * t * t,
      -long * t,
      loose * Math.cos(turn) - 2,
    ]
  })
}

/** Where the garland ends: the rest of it hangs down from the last nail. */
export function tail(): Part[] {
  const fir = new Mesh()
  for (let n = 0; n < STRANDS; n++)
    twig(fir, strand(n), { long: 15, count: 150, seed: 40 + n })
  // Below the baubles that hang from the same nail, and not on them.
  const spots: Point[] = [
    [-6, -13, NEEDLES],
    [6, -68, NEEDLES],
    [-9, -75, NEEDLES],
    [-1, -90, NEEDLES],
  ]
  return [
    { mesh: fir, kind: BRICK, art: 'tones' },
    lights(spots, { size: 19, heart: 0.1 }),
  ]
}
