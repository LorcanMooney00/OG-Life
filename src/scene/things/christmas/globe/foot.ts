import { Mesh, STRIDE } from '../../../geometry'
import { WOOD } from '../../../kinds'
import type { Part } from '../../shapes'
import { seen } from './forms'

/** Turned on a lathe: from the shelf up, as radius and height. */
const outline: [number, number][] = [
  [93, 0],
  [96, 1.5],
  [97.4, 5],
  [97, 9],
  [94.6, 11.6],
  [92.4, 12.4],
  [91.4, 14.4],
  [90, 20],
  [88.4, 26],
  [86.6, 31],
  [85.6, 32.6],
  [86.8, 33.6],
  [87.8, 36],
  [87.2, 39.4],
  [84.6, 42],
  [80.6, 43.4],
  [78, 43.2],
  [74, 41],
]
/** How high it is where it holds the glass. */
export const TOP = 43

/** Dark walnut, polished, with its grain running around it. The back of it is made by itself. */
export function foot(isBack = false): Part {
  const mesh = new Mesh()
  mesh.lathe(outline, 0, 0, 0, 56)
  const { data } = mesh
  for (let i = 0; i < data.length; i += STRIDE) {
    // Turned round, so that the ends of the grain meet at the back.
    for (const j of [0, 2, 3, 5]) data[i + j] *= -1
    data[i + 6] = data[i + 6] * 0.7 + 0.2
    data[i + 7] = data[i + 7] * 0.16 + 0.35
    // Some of the light in the globe gets out to its upper edge.
    const near = Math.max(0, (data[i + 1] - 33) / 10) * Math.max(0, data[i + 5])
    data[i + 8] = 0.5 + 6 * near
  }
  return {
    mesh: seen(mesh, new Mesh(), isBack),
    kind: WOOD,
    art: 'wood',
    colour: '#4c280c',
    grainScale: 1.5,
  }
}
