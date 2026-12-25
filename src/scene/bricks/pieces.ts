import { apply, Mesh, STRIDE, type Matrix, type Point } from '../geometry'
import { spotOf, type Stone, type Tone } from './palette'

/** A turn about y, then x, then z, in radians. */
export type Turn = [y?: number, x?: number, z?: number]
export type Brick = {
  /** Where its middle is, and how it is turned. */
  at: Matrix
  size: Point
  round: boolean
  studs: boolean
  tone: Tone
  stone: Stone
}

/** The thin gap that shows between two bricks. */
const GAP = 0.05
/** How much light is left low on a brick, so that rows stand apart. */
const LOW = 0.72
const STUD = { radius: 0.29, height: 0.2, sides: 6 }

function moved(
  [x, y, z]: Point,
  [turnY = 0, turnX = 0, turnZ = 0]: Turn,
  scale: number,
): Matrix {
  const [sy, cy] = [Math.sin(turnY), Math.cos(turnY)]
  const [sx, cx] = [Math.sin(turnX), Math.cos(turnX)]
  const [sz, cz] = [Math.sin(turnZ), Math.cos(turnZ)]
  const turned = [
    ...[cy * cz + sy * sx * sz, cx * sz, cy * sx * sz - sy * cz, 0],
    ...[sy * sx * cz - cy * sz, cx * cz, sy * sz + cy * sx * cz, 0],
    ...[sy * cx, -sx, cy * cx, 0],
  ].map((n) => n * scale)
  return new Float32Array([...turned, x, y, z, 1])
}

function times(a: Matrix, b: Matrix): Matrix {
  const out = new Float32Array(16)
  for (let col = 0; col < 4; col++)
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 4; i++)
        out[col * 4 + row] += a[i * 4 + row] * b[col * 4 + i]
  return out
}

/** Lays bricks one after the other, in the order they will be built. */
export class Builder {
  readonly bricks: Brick[]
  private base: Matrix
  private stone: Stone

  constructor(
    stone: Stone,
    base = moved([0, 0, 0], [], 1),
    bricks: Brick[] = [],
  ) {
    this.stone = stone
    this.base = base
    this.bricks = bricks
  }

  /** A place of its own on this one. What is laid there leans along with it. */
  on(at: Point, turn: Turn = [], scale = 1, stone = this.stone) {
    const base = times(this.base, moved(at, turn, scale))
    return new Builder(stone, base, this.bricks)
  }

  /** `y` is where it stands, and the rest its middle. */
  block(
    [x, y, z]: Point,
    size: Point,
    tone: Tone,
    { turn, studs = true }: { turn?: Turn; studs?: boolean } = {},
  ) {
    const at = times(this.base, moved([x, y + size[1] / 2, z], turn ?? [], 1))
    this.bricks.push({
      ...{ at, size, tone, studs },
      ...{ round: false, stone: this.stone },
    })
    return this
  }

  round([x, y, z]: Point, radius: number, height: number, tone: Tone) {
    const at = times(this.base, moved([x, y + height / 2, z], [], 1))
    const size: Point = [radius * 2, height, radius * 2]
    this.bricks.push({
      ...{ at, size, tone, studs: true },
      ...{ round: true, stone: this.stone },
    })
    return this
  }
}

/** Puts one brick into a mesh. */
export function lay(mesh: Mesh, brick: Brick) {
  const { at, size, round, studs, tone, stone } = brick
  const u = spotOf(tone, stone)
  const [w, h, d] = size.map((n) => n - GAP)
  const put = (p: Point, n: Point) => {
    const facing = apply(at, n).map((v, i) => v - at[12 + i]) as Point
    const open = LOW + (1 - LOW) * Math.min(1, Math.max(0, p[1] / h + 0.5))
    mesh.data.push(...apply(at, p), ...facing, u, 0.5, open)
  }
  const count = () => mesh.data.length / STRIDE
  const post = (
    [x, y, z]: Point,
    radius: number,
    height: number,
    sides: number,
  ) => {
    const first = count()
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2
      const [s, c] = [Math.sin(a), Math.cos(a)]
      const [px, pz] = [x + s * radius, z + c * radius]
      put([px, y, pz], [s, 0, c])
      put([px, y + height, pz], [s, 0, c])
      put([px, y + height, pz], [0, 1, 0])
    }
    for (let i = 0; i < sides; i++) {
      const [a, b] = [first + i * 3, first + ((i + 1) % sides) * 3]
      mesh.corners.push(a, b, b + 1, a, b + 1, a + 1)
      if (i > 1) mesh.corners.push(first + 2, a - 1, a + 2)
    }
  }
  if (round) post([0, -h / 2, 0], w / 2, h, 10)
  else
    for (const axis of [0, 1, 2])
      for (const side of [-1, 1]) {
        const [n, m] = [(axis + 1) % 3, (axis + 2) % 3]
        const first = count()
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const p: Point = [0, 0, 0]
          const facing: Point = [0, 0, 0]
          facing[axis] = side
          p[axis] = (side * [w, h, d][axis]) / 2
          p[n] = (a * side * [w, h, d][n]) / 2
          p[m] = (b * [w, h, d][m]) / 2
          put(p, facing)
        }
        mesh.corners.push(first, first + 1, first + 2)
        mesh.corners.push(first, first + 2, first + 3)
      }
  if (!studs) return
  const across = round ? 1 : Math.max(1, Math.round(size[0]))
  const deep = round ? 1 : Math.max(1, Math.round(size[2]))
  for (let i = 0; i < across; i++)
    for (let j = 0; j < deep; j++)
      post(
        [i - (across - 1) / 2, h / 2, j - (deep - 1) / 2],
        STUD.radius,
        STUD.height,
        STUD.sides,
      )
}
