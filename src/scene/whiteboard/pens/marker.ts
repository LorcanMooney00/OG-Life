import { Mesh } from '../../geometry'
import { cap, CAP } from './cap'
import { labelled, plastic, type Tone } from './plastic'
import { turned, type Outline } from './turned'

/** A pen from its end to that of its cap, and one without a cap to its tip. */
export const LONG = 80
export const BARE = 67.4
/** Where its body begins, and where the cap does. */
export const BODY = 4.8
export const MOUTH = LONG - CAP

/** How thick the body is. It gets thicker towards the cap. */
const thick = (x: number) => 5.15 + (0.6 * (x - BODY)) / (MOUTH - BODY)

const end: Outline = [
  [0.9, 0.01],
  [0.9, 2.2, 0.2],
  [0.2, 2.7, 0.3],
  [0, 3.4, 0.4],
  [0.7, 4.7, 1],
  [4.1, 5.02, 0.6],
  [4.5, 4.45],
]
const body: Outline = [
  [4.5, 4.45],
  [BODY + 0.1, thick(BODY), 0.6],
  ...[-4, -2, -1, -0.4].map((x): [number, number] => [
    MOUTH + x,
    thick(MOUTH + x),
  ]),
  [MOUTH + 0.4, thick(MOUTH), 0.4],
  [MOUTH + 0.9, 4.7],
]
/** What is under the cap: where that is held, and what holds the tip. */
const neck: Outline = [
  [0.9, 4.7],
  [1, 4.45, 0.2],
  [4.4, 4.4, 0.2],
  [4.8, 4.75, 0.3],
  [5.6, 4.75, 0.3],
  [6, 4.35, 0.2],
  [8.4, 4.2, 0.9],
  [12.6, 2.5, 0.5],
  [13.1, 1.7],
]
const tip: Outline = [
  [13, 1.75],
  [16.6, 1.7, 0.8],
  [18.3, 1.35, 1],
  [BARE - MOUTH, 0.01],
]
const fromMouth = (outline: Outline): Outline =>
  outline.map(([x, ...rest]) => [x + MOUTH, ...rest])

/** A board marker lying along x, from its end on, with its print facing the reader.
 * `clip` is how far round the clip of its cap is, if that is on it. */
export function marker(ink: Tone, clip?: number) {
  const mesh = new Mesh()
  const isCapped = clip !== undefined
  turned(mesh, end, (x) => [
    ...plastic(ink),
    1 - 0.5 * Math.exp((x - 4.5) / 0.4),
  ])
  turned(mesh, body, (x, a) => {
    const across = (x - BODY) / (MOUTH - BODY)
    // There is less light right beside the end and the cap, which are thicker.
    const near = isCapped
      ? 1 - 0.65 * Math.exp(Math.min(0, x - MOUTH) / 0.9)
      : 1
    return [
      ...labelled(ink, Math.min(1, Math.max(0, across)), 0.5 - a),
      near * (1 - 0.5 * Math.exp((4.5 - x) / 0.4)),
    ]
  })
  if (isCapped) cap(mesh, ink, { at: MOUTH, turn: clip })
  else {
    turned(mesh, fromMouth(neck), (x) => [
      ...plastic('body'),
      x < MOUTH + 1.2 ? 0.5 : 1,
    ])
    turned(mesh, fromMouth(tip), () => [...plastic('tip'), 1])
  }
  return mesh
}
