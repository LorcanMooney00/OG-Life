import { isChristmas } from '../../lib/season'
import type { Point } from '../geometry'
import { EVENING, lampWay } from '../light/lamp'
import type { Light } from '../renderer'
import { SIZE } from '../size'
import { lampIn } from './lamp'
import type { Plan } from './plan'

/**
 * How the bookcase looks in the light of the room, which its own shader reckons with in
 * another way: how bright all of it is, how much of that is the soft light, how much less
 * warm the lamp and that are than over the shelf, how much of it is missing at the back,
 * how the room shines in the polish, and what the fairy lights give the bays.
 */
type Look = {
  dim: number
  soft: { room: number; dusk: number; cool: number; pale: number }
  shut: number
  gleam: Point
  cosy: Point
}
const LOOKS: Record<'light' | 'dark', Look> = {
  light: {
    dim: 0.94,
    soft: { room: 0.65, dusk: 1, cool: 1, pale: 1 },
    shut: 0.5,
    gleam: [0.85, 0.76, 0.71],
    cosy: [0.036, 0.021, 0.009],
  },
  dark: {
    dim: 1.3,
    soft: { room: 0.27, dusk: 1, cool: 0, pale: 0.8 },
    shut: 0.75,
    gleam: [0.12, 0.09, 0.08],
    cosy: [0.21, 0.125, 0.053],
  },
}
/** What is left of the colour of the wood. Over the shelf it is lighter than walnut is. */
const WALNUT: Point = [0.78, 0.79, 0.82]
const REAR: Point = [0.66, 0.7, 0.6]
/** The lamp's light falls off a little later at the sides than that of the shelf. */
const WIDER = 1.3

/** That light for a reader who has the bookcase moved like that. It is all in the units of
 * the bookcase, which has another size in the room. */
export function onBookcase(plan: Plan, [x, y, z]: Point): Light {
  const { at, spot, far, reach } = lampIn(plan)
  const { bookcase, isDark } = plan
  const [front, wall] = [bookcase.front / SIZE, plan.wall / SIZE]
  const { dim, soft, shut, gleam, cosy } = LOOKS[isDark ? 'dark' : 'light']
  // By day it reaches everywhere, so there it can point at the bookcase as well.
  const middle = [0, (bookcase.top + bookcase.foot) / 2, plan.wall]
  const aim = (isDark ? spot : middle).map((n) => n / SIZE)
  const to = at.map((n, i) => n / SIZE - aim[i])
  const off = Math.hypot(...to)
  const usual = lampWay(EVENING)
  const wide = (reach * WIDER * off) / far
  return {
    pool: [aim[0] + x, aim[1] + y, wide],
    depth: -wall - z,
    evening: {
      ...{ ...EVENING, ...soft, away: off / wide, outside: 0.02 },
      lean: to.map((n, i) => n / off - usual[i]) as Point,
    },
    settle: 0,
    dim,
    apart: {
      part: 1,
      front: front + z,
      deep: front - wall,
      ...{ shut, gleam, walnut: WALNUT, rear: REAR },
      cosy: isChristmas(new Date()) ? cosy : [0, 0, 0],
    },
  }
}
