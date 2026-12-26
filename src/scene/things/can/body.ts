import { unit, type Mesh, type Point } from '../../geometry'
import { smooth, type Outline } from '../outline'
import { tube } from '../shapes'

/** Its middle, and how high and wide its mouth is. */
export const MIDDLE = -24
export const MOUTH = 78
export const NECK = 27

const BELLY = smooth(
  [
    [40.4, 6.6],
    [41.6, 16],
    [40.6, 30],
    [37, 46],
    [31.6, 60],
    [28, 70],
    [NECK, MOUTH - 2],
  ],
  5,
)
/** The foot is rolled over a wire, and so is the rim. Then it goes down inside. */
const OUTLINE: Outline = [
  [0, 0],
  [39, 0],
  [41.6, 1.2],
  [42.2, 3.2],
  [41, 5.2],
  ...BELLY,
  [NECK + 1.8, MOUTH - 1.4],
  [NECK + 2.6, MOUTH + 0.4],
  [NECK + 1.8, MOUTH + 2.2],
  [NECK, MOUTH + 2.4],
  [NECK - 1, MOUTH + 1],
  [NECK - 1, MOUTH - 8],
  [NECK + 4, MOUTH - 26],
  [0, MOUTH - 28],
]

/** A wire around its shoulder, which keeps the thin sheet round. */
const WIRE: Outline = [
  [30.6, 59.6],
  [32.4, 60],
  [33, 61],
  [32.4, 62],
  [30.2, 62.6],
]

/** The part that holds the water. */
export function body(mesh: Mesh) {
  for (const outline of [OUTLINE, WIRE]) mesh.lathe(outline, MIDDLE, 0, 0, 48)
  hood(mesh)
}

/** Over the half of its mouth that the water would run over first. */
function hood(mesh: Mesh) {
  const [wide, high] = [NECK + 1, 15]
  mesh.grid(20, 8, (u, v) => {
    const [a, b] = [u * Math.PI, (1 - v) * 0.5 * Math.PI]
    const [x, y, z] = [
      Math.sin(b) * Math.sin(a),
      Math.cos(b),
      Math.sin(b) * Math.cos(a),
    ]
    return [
      [MIDDLE + wide * x, MOUTH + 1 + high * y, wide * z],
      unit([x / wide, y / high, z / wide]),
      ...([u, v] as const),
    ]
  })
  const edge = Array.from({ length: 25 }, (_, i): Point => {
    const b = (i / 24 - 0.5) * Math.PI
    return [MIDDLE, MOUTH + 1 + high * Math.cos(b), wide * Math.sin(b)]
  })
  tube(mesh, edge, 1.1, 6)
}
