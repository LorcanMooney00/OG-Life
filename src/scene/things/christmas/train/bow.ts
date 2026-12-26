import type { Tone } from '../../../bricks/palette'
import { place, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { ribbon } from '../ribbon'

/** Half as wide as its ribbon. */
const WIDE = 2
/** One loop of it, from the knot and back to it, and one of its ends. */
const LOOP: Point[] = [
  [0, 1, 0],
  [3, 5, 0],
  [8, 7.6, 0.5],
  [11.6, 5.4, 1],
  [9.6, 2.2, 1],
  [4, 1, 0.5],
  [0, 0.6, 0],
]
const TAIL: Point[] = [
  [0, 1, 0],
  [3.4, 1.8, 5],
  [5.4, 0.6, 11],
  [6.4, -3.4, 13.4],
  [8.4, -9.4, 14],
]

type Silk = [outside: Tone, inside: Tone]

/** A small bow on a parcel so high and so deep, its ends hanging down in front. */
export function bow(mesh: Mesh, high: number, deep: number, silk: Silk) {
  for (const way of [-1, 1]) {
    ribbon(
      mesh,
      LOOP.map(([x, y, z]) => [way * x, high + y, z]),
      {
        half: (t) => [0, 0, way * WIDE * (0.5 + 0.8 * Math.sin(Math.PI * t))],
        ...{ tones: silk, columns: 2, thick: 0.15 },
        open: (t) => [1, 0.25 + 0.5 * Math.sin(Math.PI * t)],
      },
    )
    const near = (deep / 2 + 1) / 13.4
    ribbon(
      mesh,
      TAIL.map(([x, y, z]) => [way * x, high + y, z * near]),
      {
        half: (t) => [WIDE * 0.95, 0, -way * WIDE * 0.5 * (1 - t)],
        ...{ tones: [silk[1], silk[0]], columns: 2, thick: 0.15 },
        ...{ notch: 1.8, open: (t) => [0.5, 0.55 + 0.45 * t] },
      },
    )
  }
  const knot: [number, number][] = [
    [1.6, -0.6],
    [2.5, 0.6],
    [2.3, 2.2],
    [0, 3],
  ]
  add(mesh, (m) => m.lathe(knot, 0, 0, 0, 8), {
    ...{ tone: silk[0], to: place([0, high + 0.3, 0.6]) },
  })
}
