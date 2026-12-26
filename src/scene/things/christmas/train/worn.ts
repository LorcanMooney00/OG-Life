import type { Mesh, Point } from '../../../geometry'
import { chance } from '../fir'
import { planed } from './wood'

/** An edge that two sides meet at: how long it is, and for each spot along it where that
 * is and which way the two sides face there. */
export type Edge = {
  long: number
  spot: (along: number) => { at: Point; a: Point; b: Point }
}
type Wear = {
  /** How far onto its two sides the paint has come off, at the most. */
  much: number
  seed: number
  /** How round the edge is. */
  round?: number
}
/** How far bare wood lies over the paint, for it not to flicker. */
const OVER = 0.16

/** From one corner to another. */
export function straight(from: Point, to: Point, a: Point, b: Point): Edge {
  const long = Math.hypot(...from.map((n, i) => to[i] - n))
  const spot = (along: number) => ({
    at: from.map((n, i) => n + ((to[i] - n) * along) / long) as Point,
    ...{ a, b },
  })
  return { long, spot }
}

/** Around something round. `across` and `up` are the two ways that it goes round in. */
export function round(
  middle: Point,
  radius: number,
  [across, up]: [Point, Point],
  b: Point,
): Edge {
  const spot = (along: number) => {
    const turn = along / radius
    const a = across.map(
      (n, i) => n * Math.sin(turn) + up[i] * Math.cos(turn),
    ) as Point
    return { at: middle.map((n, i) => n + radius * a[i]) as Point, a, b }
  }
  return { long: radius * Math.PI * 2, spot }
}

/** Where hands have rubbed the paint off an edge over the years: a thin line of bare wood
 * that comes and goes, and that is wider here and there. */
export function rubbed(
  mesh: Mesh,
  { long, spot }: Edge,
  { much, seed, round: r = 1.4 }: Wear,
) {
  // From the middle of the rounding to where a side begins.
  const bend = (r * Math.PI) / 4
  const rows = Math.round(long / 2.3)
  /** How far it reaches there onto one of the sides. */
  const reach = (row: number, side: number) => {
    const slow =
      Math.sin(row * 0.9 + seed * 2.1) + Math.sin(row * 0.37 + seed * 5.3)
    const luck = chance(row, seed + side)
    const wide = Math.max(0, slow - 0.75 + 0.5 * luck) * much
    return Math.max(0, bend * (0.42 + 0.3 * slow + 0.6 * (luck - 0.5))) + wide
  }
  const draw = (m: Mesh) =>
    m.grid(3, rows, (u, v) => {
      const row = Math.round(v * rows)
      const { at, a, b } = spot(v * long)
      const side = u < 0.5 ? -1 : 1
      const all = reach(row, side)
      const far = u === 0 || u === 1 ? all : Math.min(all, 0.6 * bend)
      // Round the corner first, and then along the side.
      const [on, off] = side < 0 ? [a, b] : [b, a]
      const turn = Math.PI / 4 - Math.min(far, bend) / r
      const [c, d] = [Math.cos(turn), Math.sin(turn)]
      const facing = on.map((k, i) => c * k + d * off[i]) as Point
      const flat = Math.max(0, far - bend)
      const place = at.map(
        (k, i) =>
          k - r * (on[i] + off[i]) + (r + OVER) * facing[i] - flat * off[i],
      ) as Point
      return [place, facing, 0, 0, 1.9]
    })
  planed(mesh, draw, { from: seed * 0.37 })
}
