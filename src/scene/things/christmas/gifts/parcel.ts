import type { Tone } from '../../../bricks/palette'
import { STRIDE, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { block } from '../block'

type Spot = [x: number, y: number]
/** How far the edges of a present are rounded. */
export const ROUND = 1.8
/** How wide the shade beside something that lies on the paper is. */
export const SHADE = 3
/** How far the ends stand out, as the paper is folded in there. */
export const FOLDS = 2
/** How far one layer is from the next, which not every phone can tell apart any
 * closer. */
const LAYER = 0.4

/** Paper is never quite flat, which satin colours show. */
const SATIN = 0.05
/** Matt paper has a rim of light wherever it bends, so it bends less. */
const MATT = 0.012
const uneven =
  (much: number) =>
  ([x, y, z]: Point) =>
    much *
    (Math.sin(x * 0.13 + y * 0.09) + 0.8 * Math.sin(y * 0.21 - z * 0.17 + 2))

/** A box in paper, matt unless it has a tone. The middle of its foot is at zero. */
export function parcel(mesh: Mesh, [w, h, d]: Point, tone?: Tone) {
  const start = mesh.data.length
  const box = {
    round: ROUND,
    cells: [6, 5, 4] as Point,
    uneven: uneven(tone === undefined ? MATT : SATIN),
  }
  add(mesh, (m) => block(m, [-w / 2, 0, -d / 2], [w / 2, h, d / 2], box), {
    tone,
  })
  // Hardly any light gets to where it stands.
  for (let i = start; i < mesh.data.length; i += STRIDE)
    mesh.data[i + 8] = 0.45 + 0.55 * Math.min(1, mesh.data[i + 1] / (h * 0.16))
}

/** How the paper is folded in at one end: the upper flap, and the lower over it. */
export function folds(
  mesh: Mesh,
  [w, h, d]: Point,
  { way, tone }: { way: -1 | 1; tone: Tone },
) {
  const on = ([z, y]: Spot, out: number): Point => [way * (w / 2 + out), y, z]
  const edge = d / 2 - ROUND * 0.4
  for (const [foot, up, deep, layer] of [
    [h - ROUND * 0.4, -1, h * 0.5, 1],
    [ROUND * 0.4, 1, h * 0.58, 3],
  ]) {
    const wide = (t: number) => Math.max(edge - deep * t * 0.8, d * 0.05)
    const line: Spot[] = [
      [-edge, foot],
      [-wide(1), foot + up * deep],
      [wide(1), foot + up * deep],
      [edge, foot],
    ]
    const shade = (m: Mesh) =>
      m.grid(3, 1, (u, v) => {
        const [z, y] = line[Math.round(u * 3)]
        const past = u > 0.1 && u < 0.9 ? up * v * SHADE : 0
        const spot: Spot = [z + Math.sign(z) * v * SHADE, y + past]
        return [on(spot, layer * LAYER), [way, 0, 0], 0, 0, 0.1 + 0.9 * v]
      })
    const flap = (m: Mesh) =>
      m.grid(4, 4, (u, v) => {
        const spot: Spot = [(u * 2 - 1) * wide(v), foot + up * deep * v]
        const at = on(spot, (layer + 1) * LAYER)
        const bent = uneven(SATIN)(at)
        return [at, [way, -up * 0.1 + bent, bent], 0, 0]
      })
    add(mesh, shade, { tone })
    add(mesh, flap, { tone })
  }
}

/** Small dots in rows on the front, the top and the left of a box. */
export function dots(mesh: Mesh, [w, h, d]: Point, apart: number, tone: Tone) {
  const out = 2 * LAYER
  const sides: [Spot, Point, (x: number, y: number) => Point][] = [
    [[w, h], [0, 0, 1], (x, y) => [x, y + h / 2, d / 2 + out]],
    [[w, d], [0, 1, 0], (x, y) => [x, h + out, y]],
    [[d, h], [-1, 0, 0], (x, y) => [-w / 2 - FOLDS, y + h / 2, x]],
  ]
  const dot = (m: Mesh, facing: Point, at: (x: number, y: number) => Point) =>
    // Six corners, as three strips from its left to its right.
    m.grid(1, 3, (u, v) => {
      const a = v * Math.PI * (u ? 1 : -1)
      return [at(1.4 * Math.cos(a), 1.4 * Math.sin(a)), facing, 0, 0]
    })
  const draw = (m: Mesh) => {
    for (const [[wide, high], facing, on] of sides) {
      const rows = Math.floor((high - 8) / apart)
      for (let row = -rows; row <= rows; row++)
        for (let i = -9; i <= 9; i++) {
          const x = (i + (row % 2) / 2) * apart
          if (Math.abs(x) > wide / 2 - 4) continue
          dot(m, facing, (dx, dy) => on(x + dx, (row * apart) / 2 + dy))
        }
    }
  }
  add(mesh, draw, { tone })
}
