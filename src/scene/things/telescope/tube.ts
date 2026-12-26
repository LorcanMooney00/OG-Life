import type { Mesh } from '../../geometry'
import { aimed } from './aim'
import { turned, type Outline } from './turned'

/** How thick each tube is: two that slide into the next one, and the barrel. */
const [FIRST, SECOND, BARREL] = [8.8, 12, 17.2]
/** Where the leather is on the barrel. */
const LEATHER = [151, 211]

const eyepiece: Outline = [
  [7, 0, 0.4],
  [10.4, 0.4],
  [11.2, 1.6],
  [11, 3.4],
  [9.8, 6],
  [9.3, 8.4],
  [10.3, 9.4],
  [10.5, 10.6],
  [9.8, 11.8],
  [FIRST, 12.2, 0.5],
]
/** From a tube to the thicker one that it slides into, which ends in two rings. */
const into = (at: number, thin: number, thick: number): Outline => [
  [thin, at - 4],
  [thin, at, 0.3],
  [thick - 1, at],
  [thick - 1, at],
  [thick + 0.6, at + 1.1],
  [thick + 0.9, at + 2.7],
  [thick + 0.1, at + 4],
  [thick + 0.1, at + 6.2, 0.6],
  [thick + 1.1, at + 7.2],
  [thick + 1.1, at + 8.7],
  [thick + 0.1, at + 9.8, 0.5],
  [thick, at + 13],
]
/** The band that the fork holds it by. */
const band: Outline = [
  [17, 137.6, 0.4],
  [19.2, 137.6],
  [19.2, 137.6],
  [20, 138.6],
  [20, 149.4],
  [19.2, 150.4],
  [19.2, 150.4],
  [17, 150.4, 0.4],
]

/** The brass from the eyepiece up to the leather. */
export function tubes(mesh: Mesh) {
  const all: Outline = [
    ...eyepiece,
    [FIRST, 16],
    ...into(64.6, FIRST, SECOND),
    ...into(124, SECOND, BARREL),
    [BARREL, LEATHER[0], 0.5],
  ]
  for (const part of [all, band]) turned(mesh, part, { to: aimed, steps: 32 })
}

/** The leather around the barrel, with a line pressed into it beside both ends. */
export function hide(mesh: Mesh) {
  const [from, to] = LEATHER
  const end: Outline = [
    [17.4, 0.3, 0.3],
    [18.4, 1.2, 0.8],
    [18.8, 3.2],
    [18.8, 5],
    [18.4, 5.8, 0.4],
    [18.8, 6.6],
  ]
  const outline: Outline = [
    ...end.map(([out, at, open]): Outline[0] => [out, from + at, open]),
    ...end.map(([out, at, open]): Outline[0] => [out, to - at, open]).reverse(),
  ]
  turned(mesh, outline, { to: aimed, steps: 32, covers: [300, 300] })
}
