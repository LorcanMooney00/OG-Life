import type { Limb } from './limb'

/** What `near` found: how far off the surface is, less than nothing inside of it, and which
 * way it faces there. It is asked thousands of times, so it makes nothing new. */
export const found = { far: 0, x: 0, y: 0, z: 0 }

/** Looks for the nearest surface of these limbs from a spot that is not far from it. */
export function near(limbs: Limb[], x: number, y: number, z: number) {
  found.far = Infinity
  for (const limb of limbs) {
    const { at, way, side, up, wide, high, wider, higher } = closest(
      limb,
      x,
      y,
      z,
    )
    const a = x - at[0]
    const b = y - at[1]
    const c = z - at[2]
    const w = a * way[0] + b * way[1] + c * way[2]
    const s = a * side[0] + b * side[1] + c * side[2]
    const h = a * up[0] + b * up[1] + c * up[2]
    // How much larger the oval through this spot is, and how fast that grows each way.
    const half = Math.max(0.1, wide + wider * w)
    const tall = Math.max(0.1, high + higher * w)
    const size = Math.sqrt((s / half) ** 2 + (h / tall) ** 2) || 1e-6
    const p = s / (half * half * size)
    const q = h / (tall * tall * size)
    const r = -((p * s * wider) / half + (q * h * higher) / tall)
    const steep = Math.sqrt(p * p + q * q + r * r)
    // Past its end it is further off the further one goes on.
    const past = at === limb[0].at ? -w : at === limb.at(-1)!.at ? w : 0
    const far = (size - 1) / steep + Math.max(0, past)
    if (far >= found.far) continue
    found.far = far
    found.x = (side[0] * p + up[0] * q + way[0] * r) / steep
    found.y = (side[1] * p + up[1] * q + way[1] * r) / steep
    found.z = (side[2] * p + up[2] * q + way[2] * r) / steep
  }
}

/** The slice whose middle is the closest to a spot. */
function closest(limb: Limb, x: number, y: number, z: number) {
  let best = limb[0]
  let least = Infinity
  for (let i = 0; i < limb.length; i++) {
    const { at } = limb[i]
    const a = x - at[0]
    const b = y - at[1]
    const c = z - at[2]
    const far = a * a + b * b + c * c
    if (far >= least) continue
    least = far
    best = limb[i]
  }
  return best
}
