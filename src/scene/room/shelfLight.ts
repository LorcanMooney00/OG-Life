import type { Point } from '../geometry'
import { EVENING, lampWay } from '../light/lamp'
import type { Light } from '../renderer'
import { lampIn } from './lamp'
import type { Plan } from './plan'

/**
 * How the bookcase looks in the light of the room, which its own shader reckons with in
 * another way: how bright the lamp is there and how much less warm than over the shelf,
 * and the soft light of the room, which gets less in the bays.
 */
const LOOKS = {
  light: { dim: 1.25, room: 0.62, dusk: 0.85, cool: 0.9, pale: 0.6 },
  dark: { dim: 1.3, room: 0.26, dusk: 0.6, cool: 0, pale: 0 },
}
/** The lamp's light falls off a little sooner in the middle than that of the shelf. */
const WIDER = 0.95

/** That light for a reader who has moved the room by `view`. */
export function onBookcase(plan: Plan, [x, y, z]: Point): Light {
  const { at, far, reach } = lampIn(plan)
  const { bookcase, wall, isDark } = plan
  const { dim, ...soft } = LOOKS[isDark ? 'dark' : 'light']
  // By day it reaches everywhere, so there it can point at the bookcase as well.
  const spot = isDark
    ? lampIn(plan).spot
    : [0, (bookcase.top + bookcase.foot) / 2, wall]
  const to = at.map((n, i) => n - spot[i])
  const off = Math.hypot(...to)
  const usual = lampWay(EVENING)
  const wide = reach * WIDER * (isDark ? off / far : 1)
  return {
    pool: [spot[0] + x, spot[1] + y, wide],
    depth: -wall - z,
    evening: {
      ...{ ...EVENING, ...soft, away: off / wide, large: 0, squat: 0 },
      lean: to.map((n, i) => n / off - usual[i]) as Point,
      outside: 0.02,
    },
    settle: 0,
    dim,
  }
}
