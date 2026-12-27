import { apply, Mesh, place, STRIDE, type Point } from '../../geometry'
import { add, curve, tube } from '../shapes'
import { spotOf } from './art'
import { bend, card, HOLE } from './card'
import { GLASS_JAR } from './glass'
import { loose, twine } from './twine'

/** Where the middle of the card hangs, and how far it is askew. */
const HANGS: Point = [0, 47, GLASS_JAR.round + 1.4]
const ASKEW = 1.6
/** The twine is tied under the thread. */
const TIED = 92
const THICK = 1.3

/** How far the glass goes out, from under the thread for a lid down to its side. */
const side = [
  [95, 28.2],
  [91, 26.6],
  [87, 28.2],
  [82.5, 30.6],
  [76.5, 32.4],
  [70, 33],
]
function roundAt(y: number) {
  const below = side.findIndex(([high]) => high <= y)
  if (below < 1) return side.at(below)![1]
  const [[a, r], [b, s]] = [side[below - 1], side[below]]
  return s + ((r - s) * (y - b)) / (a - b)
}
/** A spot that far in front of the glass. */
const against = ([x, y, off]: Point): Point => [
  x,
  y,
  Math.sqrt((roundAt(y) + off) ** 2 - x * x),
]

/** Wound round the neck. Nobody sees behind the pens that it is only a wire there. */
function wound(mesh: Mesh, up: number, slope: number) {
  const arc = (from: number, to: number, steps: number) =>
    Array.from({ length: steps + 1 }, (_, i): Point => {
      const a = from + (i / steps) * (to - from)
      const r = GLASS_JAR.neck + THICK
      const y = TIED + up + slope * Math.sin(a)
      return [r * Math.sin(a), y, r * Math.cos(a)]
    })
  twine(mesh, arc(-1.75, 1.75, 36), THICK)
  const start = mesh.data.length
  tube(mesh, arc(1.7, 2 * Math.PI - 1.7, 14), THICK * 0.9, 5)
  const [u, v] = spotOf('twine')
  for (let i = start; i < mesh.data.length; i += STRIDE) {
    mesh.data[i + 6] = u
    mesh.data[i + 7] = v
  }
}

/** From behind the twine round the neck, down the shoulder and behind the card, and
 * through its hole, where a knot keeps it. */
function hung(mesh: Mesh, way: number) {
  const to = place(HANGS, 1, 0, 0, ASKEW)
  const [x, y] = [way * HOLE[0], HOLE[1]]
  const front = bend(x, y)
  const hole = (a: number, b: number, c: number) =>
    apply(to, [x + way * a, y + b, front + c])
  const down: Point[] = [
    [way * 2.6, TIED + 0.6, 1.2],
    [way * 5.6, 85.5, 1.3],
    [way * 9.4, 77, 1.2],
    [way * 12.6, 70, 1.2],
  ]
  twine(
    mesh,
    curve([...down.map(against), hole(-1.4, 2.6, -2.7), hole(-0.2, 0, -0.9)]),
    THICK * 0.92,
  )
  loose(
    mesh,
    curve(
      [
        hole(-0.2, 0, -0.9),
        hole(-0.9, 0.3, 0.3),
        hole(-0.8, 1.5, 1),
        hole(0.8, 1.8, 1.2),
        hole(1.8, 0.2, 1.2),
        hole(0.6, -1.6, 1.1),
        hole(-1.3, -1, 1.5),
        hole(-1.1, 0.8, 2.3),
        hole(0.6, 1.2, 2.5),
        hole(2.4, 0.3, 1.9),
        hole(3.9, -0.8, 1.1),
      ],
      4,
    ),
    THICK * 0.66,
  )
}

/** One loop of the bow, and the end that hangs down on that side. The two are not quite
 * the same, as nobody ties them so. */
function half(mesh: Mesh, way: number) {
  const [big, low] = way < 0 ? [1.08, -0.8] : [1, 0]
  const loop: Point[] = [
    [0.6, 0.4, 2.2],
    [5, 4.4, 3.2],
    [10.6, 6.2 + low, 2.8],
    [14.4, 3.4 + low, 2],
    [13.4, -0.8 + low, 1.7],
    [8, -1.8 + low / 2, 2.4],
    [0.6, -0.3, 2.4],
  ]
  const end: Point[] = [
    [0.4, 0, 2.6],
    [3.8, -2, 3.8],
    [8.8, -3.8, 3.2],
    [13.6, -7.4 + low, 2.4],
    [16.6 - low, -12.6 + 2 * low, 1.6],
  ]
  const placed = (line: Point[], size: number) =>
    curve(
      line.map(([x, y, off]) => against([way * x * size, TIED + 1 + y, off])),
    )
  twine(mesh, placed(loop, big), THICK)
  loose(mesh, placed(end, 1), THICK)
}

/** What holds the bow: once over its middle, from above to below. */
function knot(mesh: Mesh) {
  const line: Point[] = [
    [-0.5, 2.6, 0.8],
    [-0.5, 2.5, 3],
    [0, 0.4, 4.4],
    [0.6, -2, 3.3],
    [0.6, -2.4, 0.8],
  ]
  for (const aside of [-0.8, 0.9])
    twine(
      mesh,
      curve(
        line.map(([x, y, off]) => against([x + aside, TIED + 1 + y, off])),
        4,
      ),
      THICK,
    )
}

/** Card that hangs from twine round the neck of the jar, a little askew. */
export function label() {
  const mesh = new Mesh()
  wound(mesh, -0.3, 0.25)
  wound(mesh, 2.4, -0.3)
  for (const way of [-1, 1]) {
    hung(mesh, way)
    half(mesh, way)
  }
  knot(mesh)
  add(mesh, card, { to: place(HANGS, 1, 0, 0, ASKEW) })
  return mesh
}
