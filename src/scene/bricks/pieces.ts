import type { Stone } from '../../lib/bricks/stones'
import type { Mesh, Matrix, Point } from '../geometry'
import { BARE, spotOf, type Tone } from './palette'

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
  /** Whether it is the plate of a picture, which the light has to know its way on. */
  bare?: boolean
}

/** The thin gap that shows between two bricks. */
export const GAP = 0.05
/** How much light is left low on a brick, so that rows stand apart. */
const LOW = 0.72
export const STUD = { radius: 0.29, height: 0.2, sides: 6 }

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
    {
      turn,
      studs = true,
      bare,
    }: { turn?: Turn; studs?: boolean; bare?: boolean } = {},
  ) {
    const at = times(this.base, moved([x, y + size[1] / 2, z], turn ?? [], 1))
    this.bricks.push({
      ...{ at, size, tone, studs, bare },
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

const turns = (sides: number) =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2
    return [Math.sin(a), Math.cos(a)]
  })
const around = { stud: turns(STUD.sides), round: turns(10) }
const square = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]

/** Puts one brick into a mesh. There are thousands, so it makes no lists. */
export function lay(mesh: Mesh, brick: Brick) {
  const { at: m, size, round, studs, tone, stone, bare } = brick
  const u = spotOf(tone, stone)
  const [w, h, d] = size.map((n) => n - GAP)
  let side = -1 / BARE.studs
  const put = (
    ...[x, y, z, nx, ny, nz]: [number, number, number, number, number, number]
  ) => {
    const open = LOW + (1 - LOW) * Math.min(1, Math.max(0, y / h + 0.5))
    mesh.put(
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14],
      m[0] * nx + m[4] * ny + m[8] * nz,
      m[1] * nx + m[5] * ny + m[9] * nz,
      m[2] * nx + m[6] * ny + m[10] * nz,
      bare ? (x + size[0] / 2) / BARE.studs : u,
      bare ? BARE.middle + side * (z + size[2] / 2) : 0.5,
      open,
    )
  }
  const post = (
    [x, y, z]: Point,
    radius: number,
    height: number,
    sides: number[][],
  ) => {
    const first = mesh.size
    for (const [s, c] of sides) {
      const [px, pz] = [x + s * radius, z + c * radius]
      put(px, y, pz, s, 0, c)
      put(px, y + height, pz, s, 0, c)
      put(px, y + height, pz, 0, 1, 0)
    }
    for (let i = 0; i < sides.length; i++) {
      const [a, b] = [first + i * 3, first + ((i + 1) % sides.length) * 3]
      mesh.triangle(a, b, b + 1)
      mesh.triangle(a, b + 1, a + 1)
      if (i > 1) mesh.triangle(first + 2, a - 1, a + 2)
    }
  }
  if (round) post([0, -h / 2, 0], w / 2, h, around.round)
  else
    for (const side of [-1, 1]) {
      const [x, y, z] = [(side * w) / 2, (side * h) / 2, (side * d) / 2]
      const first = mesh.size
      for (const [a, b] of square) put(x, a * y, (b * d) / 2, side, 0, 0)
      for (const [a, b] of square) put((b * w) / 2, y, a * z, 0, side, 0)
      for (const [a, b] of square) put(a * x, (b * h) / 2, z, 0, 0, side)
      for (let i = first; i < first + 12; i += 4) {
        mesh.triangle(i, i + 1, i + 2)
        mesh.triangle(i, i + 2, i + 3)
      }
    }
  if (!studs) return
  side = -side
  const across = round ? 1 : Math.max(1, Math.round(size[0]))
  const deep = round ? 1 : Math.max(1, Math.round(size[2]))
  for (let i = 0; i < across; i++)
    for (let j = 0; j < deep; j++)
      post(
        [i - (across - 1) / 2, h / 2, j - (deep - 1) / 2],
        ...([STUD.radius, STUD.height, around.stud] as const),
      )
}
