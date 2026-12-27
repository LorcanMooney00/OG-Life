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

type Halo = Parameters<typeof halos>[0][number]
type Light = {
  /** How far back the wall is. */
  wall: number
  /** How bright each of them is on the wall and on the shelf. */
  onWall: number
  onShelf: number
  /** Half as thick as the candles are, if their light comes out through the wax. */
  thick?: number
}

/** The brightest spot of a flame on wax that ends there. */
export const fireOn = ([x, y, z]: Point): Point => [x, y + FIRE, z]

/** The light around one flame: on the wall and on the shelf, and in the air. */
const lightOf = (
  about: Point,
  { wall, onWall, onShelf }: Light,
  [x, y, z] = about,
): Halo[] => [
  { at: [x, y, wall], size: [300, 270], bright: onWall },
  { at: [x, y, wall], size: [140, 140], bright: onWall / 2 },
  { at: [x, 0.8, z + 8], size: [230, 130], bright: onShelf, form: 'lying' },
  { at: [x, y, z - 1], size: [34, 46], bright: 0.8, about },
  { at: [x, y - 6, z - 0.5], size: [17, 66], bright: 1, form: 'flame', about },
  { at: [x, y, z + 50], size: [110, 110], bright: 0.22, about },
]

/** What of it comes out again through the front of thick wax. */
const through = (about: Point, thick: number, [x, y, z] = about): Halo => ({
  at: [x + thick * 0.27, y - FIRE - 9, z + thick + 1],
  size: [thick * 1.25, 24],
  ...{ bright: 0.8, about },
})

/** The flames of candles that stand together, and their light on what is around them.
 * The top of the wax of each is at one of these spots. */
export function fires(tops: Point[], light: Light): Part[] {
  const look = { colour: BRIGHT, heart: 0.8 }
  const [first, ...rest] = tops.map(([x, y, z], i, all) =>
    // They don't all lean the same way, nor are they all as high.
    flame(
      [x, y + FOOT, z],
      [i % 2 ? -SIZE[0] : SIZE[0], SIZE[1] - (i % 3) * 2],
      { ...look, about: all[i] },
    ),
  )
  for (const { mesh } of rest) first.mesh.join(mesh)
  const at = tops.map(fireOn)
  const { thick } = light
  const all = at.flatMap((fire) => lightOf(fire, light))
  if (thick) all.push(...at.map((fire) => through(fire, thick)))
  return [halos(all, WARM), first]
}
