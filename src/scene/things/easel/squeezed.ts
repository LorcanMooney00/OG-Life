import type { Point } from '../../geometry'

/** How round a full tube of paint is, and how long without its cap. */
export const ROUND = 7
export const LONG = 45
/** How much of its roundness is gone at its end, from where it has been squeezed, and how
 * much deeper a thumb has pressed it halfway. */
const GONE = 0.86
const THUMB = 1.6

/** A spot on it and which way it faces there, by how far around it (`u`, from below) and
 * along it (`v`, from the cap) that is. It gets flatter and wider towards its end, which is
 * bent to one side. */
export function squeezed(u: number, v: number, bend: number): [Point, Point] {
  const a = u * Math.PI * 2
  const [aside, up] = [Math.sin(a), -Math.cos(a)]
  const flat = ROUND * (1 - GONE * v ** 1.3)
  const wide = Math.sqrt(2 * ROUND ** 2 - flat ** 2)
  const thumb = THUMB * Math.exp(-(((v - 0.5) * 7) ** 2)) * Math.max(0, up)
  // How much each of those changes along it.
  const flatter = (-1.3 * GONE * ROUND * v ** 0.3) / LONG
  const wider = (-flat * flatter) / wide
  const deeper = (thumb * 98 * (0.5 - v)) / LONG
  const [y, z] = [up / flat, aside / wide]
  const x =
    y * (deeper - flatter * (1 + up)) -
    z * (wider * aside + (2 * bend * v) / LONG)
  const long = Math.hypot(x, y, z)
  return [
    [v * LONG, flat * (1 + up) - thumb, wide * aside + bend * v * v],
    [x / long, y / long, z / long],
  ]
}
