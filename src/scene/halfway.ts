import { QUARTER } from './eyes'

/**
 * Where to stand to have so much of either wall in sight, from the corner between them on:
 * as far away from one as from the other, which way to look, and no closer or further than
 * that. It is for a lens through which one sees `slope` to either side for each step ahead.
 * If there is no room for all of it, that of the first wall comes first.
 */
export function halfway(
  [first, second]: [first: number, second: number],
  slope: number,
  [near, far]: number[],
) {
  // From there the angle between both ends is as wide as the view.
  const view = 2 * Math.atan(slope)
  const by = 1 / Math.tan(view)
  const half = ((first + second) * (1 + by)) / 4
  const all = half + Math.sqrt(half * half - (by * first * second) / 2)
  const away = Math.max(near, Math.min(far, all))
  const begins = Math.atan(1 - first / away)
  const ends = QUARTER - Math.atan(1 - second / away)
  return { away, turned: Math.min(begins + view / 2, (begins + ends) / 2) }
}
