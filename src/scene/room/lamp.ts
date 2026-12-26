import type { Point } from '../geometry'
import { EVENING } from '../light/lamp'
import type { Light } from '../renderer'
import type { Plan } from './plan'

/**
 * The lamp of the room: large and warm, high on the left, in front. It stays where it is
 * while the reader walks past, and both the wall and the bookcase are in its light.
 */

/** Which way it is, as over the shelf, and how far off. */
export const WAY = [-0.5, 0.62, 0.86]
const AWAY = 5200
const FAR = AWAY * Math.hypot(...WAY)

type Look = {
  /** The colour of the lamp and of the room's own light, which together are white in
   * the middle of its pool. */
  lamp: number[]
  sky: number[]
  /** How far that reaches across, for half of all there is on the wall, and up, and
   * what is left of the two lights far from there. */
  reach: number[]
  dim: number[]
  /** On the bookcase: how bright it is, how strong the light of the room, what is left
   * of that far off, and how much less warm both are than over the shelf. */
  shelf: { dim: number; room: number; dusk: number; cool: number; pale: number }
}
const LOOKS: Record<'light' | 'dark', Look> = {
  // By day the shadows are lit by what walls and floor throw back, which is warm.
  light: {
    ...{ lamp: [0.49, 0.53, 0.52], sky: [0.51, 0.47, 0.48] },
    ...{ reach: [1.05, 1500], dim: [0.3, 0.82] },
    shelf: { dim: 1.25, room: 0.62, dusk: 0.85, cool: 0.9, pale: 0.6 },
  },
  // In the evening there is hardly anything but the lamp.
  dark: {
    ...{ lamp: [0.86, 0.84, 0.78], sky: [0.14, 0.16, 0.22] },
    ...{ reach: [0.8, 1150], dim: [0.05, 0.6] },
    shelf: { dim: 1.3, room: 0.26, dusk: 0.6, cool: 0, pale: 0 },
  },
}

/** Where it is, the middle of its light on the wall, and how far that reaches. */
export function lampOf({ bookcase, board, wall, k, isDark }: Plan) {
  const look = LOOKS[isDark ? 'dark' : 'light']
  // Between the two, a little over the middle, and as wide as both.
  const across = (board.right - bookcase.left) / 2
  const [x, y] = [(bookcase.right + board.left) / 2, board.top + 240 * k]
  const pool = [x, y, look.reach[0] * across, look.reach[1] * k]
  const from = [x, y, wall].map((n, i) => n + WAY[i] * AWAY)
  return { ...look, from, pool }
}

/** The same light on the bookcase, for a reader who has moved the room by `shift`. */
export function onBookcase(plan: Plan, [x, y, z]: Point): Light {
  const { pool, dim, shelf } = lampOf(plan)
  const [across, up, wide, high] = pool
  const { dim: bright, ...soft } = shelf
  return {
    pool: [across + x, up + y, wide],
    depth: -plan.wall - z,
    evening: {
      ...{ ...EVENING, ...soft, away: FAR / wide, large: 1 },
      ...{ squat: wide / high - 1, outside: dim[0] },
    },
    settle: 0,
    dim: bright,
  }
}
