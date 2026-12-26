import { Mesh, place, type Matrix, type Point } from '../geometry'
import { BRASS, BRICK } from '../kinds'
import { easelArt } from './easel/art'
import { frame, LEDGE, leaning } from './easel/frame'
import { FACE, stretched, TOP } from './easel/stretched'
import { tubeOfPaint } from './easel/tubes'
import { add, type Part } from './shapes'

/** A round head, from the wood on. */
const screw: [number, number][] = [
  [3.8, -0.5],
  [4, 0.8],
  [3.4, 2.2],
  [1.8, 3],
  [0, 3.2],
]

/** A small table easel in beech with a painting that is finished, and the tubes it was
 * painted from. */
export function easel(): Part[] {
  const all = new Mesh()
  const brass = new Mesh()
  frame(all, TOP, FACE)
  stretched(all)
  tubeOfPaint(all, 0, place([-74, 0, 0], 1.14, 14), { bend: 5 })
  tubeOfPaint(all, 1, place([-22, 0, 70], 1.14, 16), { bend: -5 })
  tubeOfPaint(all, 2, place([10, 0, 46], 1.14, -27), { bend: 4, cap: 'cream' })
  const heads: Point[] = [
    [0, 245, 2.5],
    [-52, LEDGE - 4, 24],
    [52, LEDGE - 4, 24],
    [0, TOP + 2, FACE + 4.5],
  ]
  const screws = (mesh: Mesh) => {
    for (const at of heads)
      add(mesh, (m) => m.lathe(screw, 0, 0, 0, 16), { to: onFront(at) })
  }
  add(brass, screws, { to: leaning })
  return [
    { mesh: all, kind: BRICK, art: easelArt },
    { mesh: brass, kind: BRASS, colour: '#d8c8b4' },
  ]
}
/** What is turned stands up, and this lays it on the front. */
const onFront = (at: Point): Matrix => place(at, 1, 0, 90)
