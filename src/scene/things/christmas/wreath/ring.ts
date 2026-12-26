import type { Mesh, Point } from '../../../geometry'
import { curve } from '../../shapes'
import { around, chance, needle, spots } from '../fir'

/** From the middle of the wreath to the middle of its ring. */
export const ROUND = 44
/** From deep inside to the tips. */
const tones = spots([
  ...(['fir0', 'fir0', 'fir1', 'fir1'] as const),
  ...(['fir2', 'fir2', 'fir3', 'fir4'] as const),
])

/** A spot on it: how far round, clockwise from the top, how far out from the middle of
 * the ring, and how far before that. */
export const onRing = (turn: number, out: number, before: number): Point => [
  Math.sin(turn) * (ROUND + out),
  Math.cos(turn) * (ROUND + out),
  before,
]

/** How far each sprig goes round, and out from the middle of the ring to its tip. */
const LONG = 36
const OUT = 12.5
/** Sprigs side by side around the ring: which way they lean, from outwards (0) over the
 * front (90) to inwards, and how many there are. */
const rows: [lean: number, count: number][] = [
  [-15, 14],
  [32, 15],
  [80, 14],
  [130, 13],
  [180, 11],
]
/** So far to either side from the lowest spot there are none in front, for the bow. */
const BOW = 0.75

/** Dense fir. Its sprigs lie over each other, all with their tips the same way round. */
export function ring(mesh: Mesh) {
  rows.forEach(([lean, count], row) => {
    const [c, s] = [Math.cos, Math.sin].map((f) => f((lean / 180) * Math.PI))
    for (let i = 0; i < count; i++) {
      const luck = chance(i, row + 20)
      const start = ((i + row * 0.41 + 0.4 * luck) / count) * Math.PI * 2
      const long = LONG * (0.85 + 0.3 * chance(i, row + 30))
      const middle = (start + long / ROUND / 2) % (Math.PI * 2)
      if (s > 0.7 && Math.abs(middle - Math.PI) < BOW) continue
      const line = [0, 0.35, 0.7, 1].map((t) => {
        const off = 2 + OUT * t ** 1.4 * (0.65 + 0.85 * luck)
        return onRing(start + (t * long) / ROUND, c * off, s * off)
      })
      dress(mesh, curve(line, 2), row * 40 + i)
    }
  })
}

/** High on the left and in front, where the lamp is. */
const LAMP = [-0.42, 0.62, 0.66]

/** Needles along a sprig, darker the deeper they are in the wreath, and paler on the
 * side of the lamp. */
function dress(mesh: Mesh, line: Point[], seed: number) {
  around(line, { long: 13.5, count: 30, seed }, (root, tip, out, luck) => {
    const wide = Math.hypot(tip[0], tip[1]) || 1
    const [away, before] = [wide - ROUND, tip[2]]
    const far = Math.hypot(away, before) || 1
    // Which way the ring faces there, as if it were smooth.
    const [x, y, z] = [
      ((tip[0] / wide) * away) / far,
      ((tip[1] / wide) * away) / far,
      before / far,
    ]
    const lit = x * LAMP[0] + y * LAMP[1] + z * LAMP[2]
    const outer = Math.min(1, far / 21)
    const pale = outer ** 2 * 0.5 + luck * 0.38 + lit * 0.3 - 0.14
    const tone = Math.max(0, Math.min(0.999, pale)) * tones.length
    needle(mesh, {
      ...{ root, tip, wide: 0.85, bulge: 0.3 },
      tone: tones[Math.floor(tone)],
      open: [0.15, 0.25 + 0.75 * outer ** 2 * (0.65 + 0.35 * lit)],
      facing: [x + out[0] * 0.4, y + out[1] * 0.4 + 0.25, z + 0.35],
    })
  })
}

/** What is dark inside, or one would look right through it. */
export function inside(mesh: Mesh) {
  const teeth = 36
  const away: Point = [0, -0.6, 0.8]
  const layer = (before: number, wide: number, tone: number) =>
    mesh.grid(teeth, 1, (u, v) => {
      const out = Math.round(u * teeth) % 2 ? wide : wide * 0.6
      // The teeth of one are not right behind those of the other.
      const at = onRing(u * Math.PI * 2 + before, v ? out : -out, before)
      return [at, away, tone, 0.5, 0.3]
    })
  layer(-4, 13, tones[0])
  layer(4, 9, tones[2])
}
