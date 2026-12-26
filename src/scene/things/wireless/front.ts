import type { Mesh, Point } from '../../geometry'
import { tube } from '../shapes'
import { onCloth } from './art'
import { FRONT } from './case'
import { ACROSS, BEHIND, board, shade, span } from './opening'

/** Where the cloth ends and the wood around the dial begins. */
const PART = 20
/** The middle of each bar across the cloth, and half as high as one is. */
const BARS = [46, 77.5, 109]
const HALF = 4.2

/** The wood that the dial and the knobs are on, with its grain upright. */
export const panel = (mesh: Mesh) =>
  board(mesh, [PART, ACROSS + BEHIND], FRONT, ([x, y]) => [
    y / 420 + 0.3,
    x / 330 + 0.33,
    1.25 * shade(x, y),
  ])

/** The cloth over the loudspeaker, and a line of brass beside it. */
export function cloth(mesh: Mesh, brass: Mesh) {
  const [low, high] = span(0)
  const left = -ACROSS - BEHIND
  board(mesh, [left, PART], FRONT - 3, ([x, y]) => {
    // Every bar takes some of the light from what is right below it.
    const under = BARS.reduce((sum, bar) => {
      const far = bar - y
      return far > 0 ? sum + Math.exp(-far / 7) : sum
    }, 0)
    return [
      ...onCloth((x - left) / (PART - left), (high - y) / (high - low)),
      shade(x, y) * (1 - 0.35 * Math.min(1, under)),
    ]
  })
  const line = span(PART).map((y): Point => [PART, y, FRONT])
  tube(brass, line, 1.5, 6)
}

/** Round wooden bars before the cloth. */
export function bars(mesh: Mesh) {
  const left = -ACROSS - 2
  for (const y of BARS)
    mesh.grid(4, 6, (u, v) => {
      const a = (v - 0.5) * Math.PI
      const [up, out] = [Math.sin(a), Math.cos(a)]
      const x = left + (PART - left) * u
      return [
        [x, y + HALF * up, FRONT - 3 + 6.5 * out],
        [0, up, out],
        x / 420 + y * 0.013,
        v * 0.04 + y * 0.0012 + 0.4,
        (0.6 + 0.9 * v) * (u ? 1 : 0.4),
      ]
    })
}
