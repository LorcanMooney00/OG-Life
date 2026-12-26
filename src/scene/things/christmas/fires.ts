import type { Point } from '../../geometry'
import type { Part } from '../shapes'
import { flame, halos } from './lantern/flame'

/** The colours of the light around a flame, and of the flame. */
const WARM = '#d9691c'
const BRIGHT = '#ffae48'
/** How large a flame is. */
const SIZE: [number, number] = [9, 38]
/** From the top of the wax to where its flame begins, and to its brightest spot. */
const FOOT = -4
const FIRE = 11

type Light = {
  /** How far back the wall is. */
  wall: number
  /** How bright each of them is on the wall and on the shelf. */
  onWall: number
  onShelf: number
}

/** The brightest spot of a flame on wax that ends there. */
export const fireOn = ([x, y, z]: Point): Point => [x, y + FIRE, z]

/** The light around one flame: on the wall and on the shelf, and in the air. */
const lightOf = (
  [x, y, z]: Point,
  { wall, onWall, onShelf }: Light,
): Parameters<typeof halos>[0] => [
  { at: [x, y, wall], size: [300, 270], bright: onWall },
  { at: [x, y, wall], size: [140, 140], bright: onWall / 2 },
  { at: [x, 0.8, z + 8], size: [230, 130], bright: onShelf, form: 'lying' },
  { at: [x, y, z - 1], size: [34, 46], bright: 0.8 },
  { at: [x, y - 6, z - 0.5], size: [17, 66], bright: 1, form: 'flame' },
  { at: [x, y, z + 50], size: [110, 110], bright: 0.22 },
]

/** The flames of candles that stand together, and their light on what is around them.
 * The top of the wax of each is at one of these spots. */
export function fires(tops: Point[], light: Light): Part[] {
  const look = { colour: BRIGHT, heart: 0.8 }
  const [first, ...rest] = tops.map(([x, y, z], i) =>
    // They don't all lean the same way.
    flame([x, y + FOOT, z], [i % 2 ? -SIZE[0] : SIZE[0], SIZE[1]], look),
  )
  for (const { mesh } of rest) first.mesh.join(mesh)
  return [
    halos(
      tops.flatMap((top) => lightOf(fireOn(top), light)),
      WARM,
    ),
    first,
  ]
}
