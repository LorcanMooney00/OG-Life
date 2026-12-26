import { mix } from '../../easing'
import { cross, unit, type Mesh, type Point } from '../../geometry'

export type Sail = {
  /** Its corners: below and above where it is held by the mast or a stay, and at its free
   * edge. A jib ends in one spot. */
  corners: [tack: Point, clew: Point, peak: Point, throat: Point]
  /** How far it bellies at its foot and in its middle, as a part of its width there. */
  belly: [foot: number, middle: number]
  /** How far its foot is rounded. */
  foot: number
  /** Of how many strips of cloth it is sewn, and how wide it still is at its head for
   * those: they run along its free edge, so a jib has fewer and fewer of them. */
  cloths: number
  head: number
}

const minus = (a: Point, b: Point) => a.map((n, i) => n - b[i]) as Point
/** Across a strip of cloth, from one seam to the next. */
const STEPS = [0, 0.035, 0.5, 0.965, 1]
const SEAM = 0.5
/** How far in from its free edges the light comes through, and the shade from the others. */
const EDGE = 12

/** Where a spot of the sail is, with the wind in it: `u` from the mast to its free edge,
 * `v` up. It is full towards the reader. */
export function billow({ corners, belly, foot }: Sail) {
  const [tack, clew, peak, throat] = corners
  const out = unit(cross(minus(peak, tack), minus(clew, throat)))
  const way = out[2] < 0 ? -1 : 1
  const below = Math.hypot(...minus(clew, tack))
  const above = Math.hypot(...minus(peak, throat))
  return (u: number, v: number): Point => {
    const wide = mix(below, above, v)
    const deep = mix(...belly, Math.sin(Math.PI * Math.min(1, v))) * wide
    const full = way * deep * Math.sin(Math.PI * u ** 0.75)
    const low = foot * Math.sin(Math.PI * u) * (1 - v) ** 3
    const at = (i: number) =>
      mix(mix(tack[i], clew[i], u), mix(throat[i], peak[i], u), v)
    return [
      at(0) + out[0] * full,
      at(1) + out[1] * full - low,
      at(2) + out[2] * full,
    ]
  }
}

/** A sail of cloth, strip by strip. */
export function sail(mesh: Mesh, one: Sail, rows = 12) {
  const { corners, cloths, head } = one
  const [tack, clew, , throat] = corners
  const at = billow(one)
  const wide = Math.hypot(...minus(clew, tack))
  const high = Math.hypot(...minus(throat, tack))
  const faces = (u: number, v: number) => {
    const [a, b] = [at(Math.max(0, u - 0.02), v), at(Math.min(1, u + 0.02), v)]
    const [c, d] = [at(u, Math.max(0, v - 0.02)), at(u, v + 0.02)]
    const facing = cross(minus(b, a), minus(d, c))
    return unit(facing[2] < 0 ? (facing.map((n) => -n) as Point) : facing)
  }
  for (let strip = 0; strip < cloths; strip++)
    mesh.grid(STEPS.length - 1, rows, (across, up) => {
      const step = Math.round(across * (STEPS.length - 1))
      /** How far from the free edge it is, as a part of the foot. */
      const off = (strip + STEPS[step]) / cloths
      const v = head < 1 ? up * Math.min(1, (1 - off) / (1 - head)) : up
      const left = Math.max(1e-4, mix(1, head, v))
      const u = Math.max(0, 1 - off / left)
      const seam = step % (STEPS.length - 1) || !(strip + step) ? 1 : SEAM
      // How far it is from its free edges, and from where it is held.
      const free = Math.min(off * wide, v * high)
      const held = Math.min(u * left * wide, (1 - v) * high)
      const near = (far: number) => Math.max(0, 1 - far / EDGE) ** 2
      const glow = 1 + 1.1 * near(free) - 0.35 * near(held)
      const spot = at(u, v)
      return [
        spot,
        faces(u, Math.min(0.96, v)),
        spot[0] / 700,
        spot[1] / 700,
        seam * glow,
      ]
    })
}
