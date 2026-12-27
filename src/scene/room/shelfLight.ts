import { isChristmas } from '../../lib/season'
import type { Point } from '../geometry'
import { EVENING, lampWay } from '../light/lamp'
import type { Light } from '../renderer'
import type { Block, Plan } from './plan'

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
/** How high over a floor it hangs for the lamp, whatever is under it in the room. */
const HANGS = 700

/** Where the lamp over the bookcase is, from the right side of that, over the floor and
 * before the wall, and how far across it goes on a phone, in its own units. */
const PLACE = [-2890, 5654, 6651]
const NARROW = 691
/** Where on the wall it points, from there as well, and how far its light reaches. For all
 * that the bookcase is longer than on a phone it points further to the left and reaches
 * further, or the far end would be in the dark. */
const POINTS = {
  light: { aim: [979, 859, 0], reach: 6720, longer: [0, 3] },
  dark: { aim: [-805, 1861, 0], reach: 2745, longer: [0.77, 1.6] },
}
function lampOver({ bookcase, floor, wall, k, isDark }: Plan) {
  const { aim, reach, longer } = POINTS[isDark ? 'dark' : 'light']
  const more = Math.max(0, bookcase.right - NARROW * k)
  const from = [bookcase.right, floor, wall]
  const at = from.map((n, i) => n + PLACE[i] * k)
  const spot = from.map((n, i) => n + aim[i] * k)
  spot[0] -= longer[0] * more
  const far = Math.hypot(...at.map((n, i) => n - spot[i]))
  return { at, spot, far, reach: reach * k + longer[1] * more }
}

/**
 * The room in the units of the bookcase, as if that were as large there as in those. So its
 * lamp is as much closer to it, and has as much smaller a pool, as the bookcase is smaller.
 * The one that lights the walls is much further off.
 */
function around(plan: Plan): Plan {
  const { k, size, wall } = plan
  const all = Object.entries(plan.bookcase).map(([side, n]) => [side, n / size])
  const bookcase: Block = Object.fromEntries(all)
  const floor = bookcase.foot - HANGS * k
  return { ...plan, bookcase, floor, wall: wall / size, size: 1 }
}

/** That light for a reader who has the bookcase moved like that. */
export function onBookcase(plan: Plan, [x, y, z]: Point): Light {
  const room = around(plan)
  const { at, spot, far, reach } = lampOver(room)
  const { bookcase, wall, isDark } = room
  const { dim, soft, shut, gleam, cosy } = LOOKS[isDark ? 'dark' : 'light']
  // By day it reaches everywhere, so there it can point at the bookcase as well.
  const aim = isDark ? spot : [0, (bookcase.top + bookcase.foot) / 2, wall]
  const to = at.map((n, i) => n - aim[i])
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
      front: bookcase.front + z,
      deep: bookcase.front - wall,
      ends: [x, bookcase.right],
      ...{ shut, gleam, walnut: WALNUT, rear: REAR },
      cosy: isChristmas(new Date()) ? cosy : [0, 0, 0],
    },
  }
}
