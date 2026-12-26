import { STRIDE, type Mesh, type Point } from '../../geometry'
import { skin } from '../../things/christmas/globe/forms'
import { plastic, type Tone } from './plastic'
import { turned, type Outline } from './turned'

/** From its mouth to its end. */
export const CAP = 31
/** The fine ridges that a thumb holds it by: from where to where, and how many. */
const [HELD_FROM, HELD_TO] = [4.6, 17.2]
const RIDGES = 20

const outside: Outline = [
  [0, 5.7],
  [0, 6.65, 0.5],
  [2.7, 6.7, 0.5],
  [3.1, 6.25, 0.25],
  [3.8, 6.25, 0.25],
  [4.2, 6.5, 0.35],
  [5.6, 6.49],
  // From here on there is all of the shade of the clip.
  [7.2, 6.47],
  [16.2, 6.37],
  [17.6, 6.35, 0.4],
  [18.2, 6.15, 0.4],
  [28.4, 5.7, 1.4],
  [30.3, 4.9, 1.2],
  [31, 3.2, 0.7],
  [30.6, 2.3, 0.3],
  [30.5, 0.01],
]
const inside: Outline = [
  [13, 0.01],
  [13, 4.6],
  [0.6, 5.3, 0.3],
  [0, 5.7],
]
/** The clip, from the end of the cap back to its mouth: how far along, how far out from
 * the middle, and half its width and its thickness. */
const clip: [number, number, number, number][] = [
  [29.6, 4.4, 1.5, 0.6],
  [29, 6.2, 1.55, 0.6],
  [27.9, 7.2, 1.55, 0.56],
  [26.2, 7.52, 1.55, 0.52],
  [20, 7.55, 1.5, 0.5],
  [13, 7.5, 1.45, 0.48],
  [9, 7.42, 1.4, 0.48],
  [7.6, 7.38, 1.3, 0.48],
  [6.7, 7.34, 1.05, 0.42],
  [6.3, 7.3, 0.6, 0.28],
  [6.2, 7.3, 0.06, 0.04],
]
const CLIP_TO = 6.2

const within = (n: number, from: number, to: number, soft: number) =>
  Math.min(1, Math.max(0, Math.min(n - from, to - n) / soft))

/** How much light the clip leaves to what is under it, so far `aside` of its middle. */
const underClip = (x: number, aside: number) =>
  1 - 0.72 * within(x, CLIP_TO - 0.6, 29, 1.4) * Math.exp(-((aside / 2.3) ** 4))

/** The clip `v` of the way along it, bent without a corner. */
function clipAt(v: number) {
  const spot = v * (clip.length - 1)
  const i = Math.min(clip.length - 2, Math.floor(spot))
  const t = spot - i
  const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(
    (n) => clip[Math.min(clip.length - 1, Math.max(0, n))],
  )
  return b.map(
    (n, axis) =>
      n +
      (t / 2) *
        (c[axis] -
          a[axis] +
          t * (2 * a[axis] - 5 * n + 4 * c[axis] - d[axis]) +
          t * t * (3 * (n - c[axis]) + d[axis] - a[axis])),
  )
}

/** The clip, in this direction from the middle. */
function clipped(mesh: Mesh, turn: number) {
  const [up, out] = [Math.sin(turn), Math.cos(turn)]
  // Flat, with rounded edges.
  const squared = (n: number) => Math.sign(n) * Math.abs(n) ** 0.6
  skin(
    mesh,
    [10, 16],
    (u, v): Point => {
      const [x, high, wide, thick] = clipAt(v)
      const a = -u * 2 * Math.PI
      const w = wide * squared(Math.cos(a))
      const h = high + thick * squared(Math.sin(a))
      return [x, h * up + w * out, h * out - w * up]
    },
    // Its lower side is close to the cap.
    (u) => (u > 0 && u < 0.5 ? 0.4 : 1),
  )
}

/** A cap in the colour of the ink, with its mouth `at` that spot of the pen and its clip
 * `turn` of the way round. One that lies by itself is hollow. */
export function cap(
  mesh: Mesh,
  tone: Tone,
  { at, turn, isHollow }: { at: number; turn: number; isHollow?: boolean },
) {
  const start = mesh.data.length
  clipped(mesh, turn * 2 * Math.PI)
  for (let i = start; i < mesh.data.length; i += STRIDE)
    [mesh.data[i + 6], mesh.data[i + 7]] = plastic(tone)
  turned(
    mesh,
    outside,
    (x, a) => {
      const aside = (((a - turn + 1.5) % 1) - 0.5) * 2 * Math.PI * 6.4
      return [
        ...plastic(
          tone,
          within(x, HELD_FROM, HELD_TO, 0.9),
          (a + 0.5) * RIDGES,
        ),
        underClip(x, aside) * (x > 3 && x < 4 ? 0.5 : 1),
      ]
    },
    28,
  )
  if (isHollow)
    turned(mesh, inside, (x) => [...plastic(tone), 0.6 * Math.exp(-x / 2.4)])
  for (let i = start; i < mesh.data.length; i += STRIDE) mesh.data[i] += at
}
