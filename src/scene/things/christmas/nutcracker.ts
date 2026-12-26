import { Mesh } from '../../geometry'
import { BRASS, BRICK } from '../../kinds'
import { add, type Part } from '../shapes'
import { stud } from './nutcracker/braid'
import { body } from './nutcracker/coat'
import { head } from './nutcracker/face'
import { BADGE, gold } from './nutcracker/gold'
import { hair } from './nutcracker/hair'
import { hat } from './nutcracker/hat'
import { legs } from './nutcracker/legs'
import { faceArt } from './nutcracker/painted'
import { lamp, shade, type Stick } from './shade'

/** What of him keeps the light off the rest. */
const sticks: Stick[] = [
  { from: [0, 112, 0], to: [0, 180, 0], radius: 29 },
  { from: [0, 208, 0], to: [0, 240, 0], radius: 25 },
  { from: [0, 178, 33], to: [0, 206, 30], radius: 9 },
  ...[-1, 1].flatMap((side): Stick[] => [
    { from: [side * 38.5, 187, -1], to: [side * 43.5, 104, -1], radius: 10 },
    { from: [side * 13.5, 18, 0], to: [side * 13.5, 104, 0], radius: 11 },
    { from: [side * 15, 21, 6], to: [side * 17, 21, 14], radius: 7 },
  ]),
]

/** A nutcracker, turned from wood and painted: a soldier in his best coat. */
export function nutcracker(): Part[] {
  const paint = new Mesh()
  legs(paint)
  body(paint)
  hat(paint)
  hair(paint)
  // A stone in the badge on his hat.
  const [x, y, z] = BADGE
  add(paint, (m) => stud(m, [x, y, z + 2.2], 3.3), { tone: 'ruby' })
  const face = head()
  const gilt = new Mesh()
  add(gilt, gold, { tone: 'ballGold' })
  for (const mesh of [paint, face, gilt]) {
    shade(mesh, sticks)
    lamp(mesh)
  }
  return [
    { mesh: paint, kind: BRICK, art: 'tones' },
    { mesh: face, kind: BRICK, art: faceArt },
    { mesh: gilt, kind: BRASS, art: 'tones', grainScale: 0.72 },
  ]
}
