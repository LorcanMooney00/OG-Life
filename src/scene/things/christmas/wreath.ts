import { AHEAD } from '../../bookcase/crown'
import { Mesh, place, type Point } from '../../geometry'
import { BRICK } from '../../kinds'
import { add, type Part } from '../shapes'
import type { Place, Room } from '../thing'
import { berry } from './berry'
import { lights } from './lights'
import { bow } from './wreath/bow'
import { inside, onRing, ring, ROUND } from './wreath/ring'
import { along, satin } from './wreath/satin'

/** From the middle of the wreath up to the top of the crown. */
const HIGH = 84
/** How far it hangs in front of the lip up there. */
const BEFORE = 4

/** Its ribbon goes over that lip, and down behind the fir. */
const HANGS: Point[] = [
  [0, HIGH + 0.6, -14],
  [0, HIGH + 0.6, -BEFORE],
  [0, HIGH - 1, 1.4 - BEFORE],
  [0, 64, -7],
  [0, ROUND, -11],
]
/** Where on the ring there are berries, a few together, and where lights. */
type Spot = Parameters<typeof onRing>
const berries: Spot[] = [
  [0.93, 1, 18],
  [1.04, 8, 14],
  [1.1, -2, 19],
  [2, 6, 16],
  [2.16, 3, 17],
  [4.06, 4, 17],
  [4.2, -2, 17],
  [4.24, 7, 14],
  [5.12, -2, 17],
  [5.24, 4, 19],
]
const shining: Spot[] = [
  [0.14, 7, 22],
  [0.6, -4, 23],
  [1.42, 9, 21],
  [1.8, -4, 23],
  [2.32, 9, 20],
  [4.52, 8, 21],
  [4.8, -5, 23],
  [5.52, 8, 21],
  [5.94, -4, 23],
]

/** A wreath of fir. */
export function wreath(): Part[] {
  const mesh = new Mesh()
  inside(mesh)
  ring(mesh)
  return [{ mesh, kind: BRICK, art: 'tones' }]
}

/** What is on it: a red bow, berries and small lights. By itself, so that not all of
 * it has to be made at once. */
export function trimming(): Part[] {
  const mesh = new Mesh()
  // In front, at the lowest spot of the ring.
  add(mesh, bow, { to: place([0, -ROUND, 18], 0.9) })
  const ribbon = (t: number, s: number): Point => {
    const [x, y, z] = along(HANGS, t)
    return [x + s * 5.5, y, z - s * s * 0.5]
  }
  satin(mesh, ribbon, { columns: 2, rows: HANGS.length - 1 })
  for (const spot of berries) berry(mesh, onRing(...spot), 3.4)
  const spots = shining.map((spot) => onRing(...spot))
  return [
    { mesh, kind: BRICK, art: 'tones' },
    lights(spots, { size: 17, heart: 0.1, before: 20 }),
  ]
}

/** In the middle of the crown, over the frieze. */
export const onCrown = ({ k, crown }: Room): Place[] => [
  { at: [0, crown - HIGH * k, (AHEAD + BEFORE) * k] },
]
