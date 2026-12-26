import { mix } from '../easing'
import type { Mesh } from '../geometry'

/**
 * Where the lines of a net go: from each place on in so many equal steps to where the next
 * one begins. The last one only ends it. How many there are is the same in every room, and
 * only their places differ. The renderer needs that, as it keeps the corners of a solid for
 * as long as there are as many of them.
 */
export function lines(...places: [from: number, steps?: number][]) {
  return places.flatMap(([from, steps = 1], i) => {
    const to = places[i + 1]?.[0]
    if (to === undefined) return from
    return Array.from({ length: steps }, (_, n) => mix(from, to, n / steps))
  })
}

/**
 * A sheet facing the reader, as a net of small ones between these lines. Whatever is
 * worked out at its corners spreads evenly in between. Each of them is cut in two from
 * its upper left to its lower right, which is how the shadows fall.
 */
export const net = (mesh: Mesh, across: number[], up: number[], z: number) =>
  mesh.grid(across.length - 1, up.length - 1, (u, v) => {
    const x = across[Math.round(u * (across.length - 1))]
    const y = up[Math.round((1 - v) * (up.length - 1))]
    return [[x, y, z], [0, 0, 1], x, y]
  })
