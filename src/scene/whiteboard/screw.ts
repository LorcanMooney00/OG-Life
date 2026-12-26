import type { Mesh, Point } from '../geometry'
import { placesOf, type Pair, type Spot } from '../room/outline'

const WIDE = 2.3
/** Its head from the middle on, and the slot in that. */
const HEAD: Spot[] = [
  [0, 1],
  [1.1, 0.95],
  [1.8, 0.7],
  [2.2, 0.25],
  [WIDE, -0.4],
]
const SLOT: Pair = [1.95, 0.34]
const TURNS = 14

/** How high it is so far from its middle. */
function heightAt(spots: Spot[], far: number) {
  const next = Math.max(
    1,
    spots.findIndex(([at]) => at >= far),
  )
  const [[a, p], [b, q]] = [spots[next - 1], spots[next]]
  return p + ((q - p) * (far - a)) / (b - a)
}

/**
 * Adds the round head of a screw, turned by so much, in something that goes up and down
 * across it: `under` says how high that is so far from the middle of the screw, and how
 * it leans there, `across` which way that is, and `print` is for its texture.
 */
export function screw(
  mesh: Mesh,
  [x, y, z]: Point,
  turned: number,
  across: Pair,
  under: (over: number) => { out: number; way: Pair },
  print: number,
) {
  const head = placesOf(HEAD, 99)
  const middle = z + under(0).out
  const round = (u: number) => {
    const a = u * 2 * Math.PI
    return [Math.cos(a), Math.sin(a)]
  }
  mesh.grid(TURNS, head.length - 1, (u, v) => {
    const { at, way } = head[Math.round(v * (head.length - 1))]
    const [c, s] = round(u)
    const p: Point = [x + at[0] * c, y + at[0] * s, middle + at[1]]
    return [
      p,
      [way[0] * c, way[0] * s, way[1]],
      ...([p[0] / print, p[1] / print] as const),
      1 - 0.45 * v * v,
    ]
  })
  // The shade around it, which lies on what it is in and ends as bright as that.
  mesh.grid(TURNS, 3, (u, v) => {
    const [c, s] = round(u)
    const r = WIDE - 0.2 + v
    const { out, way } = under(r * (c * across[0] + s * across[1]))
    const [px, py] = [x + r * c, y + r * s]
    return [
      [px, py, z + out + 0.06],
      [way[0] * across[0], way[0] * across[1], way[1]],
      ...([px / print, py / print] as const),
      0.4 + 0.6 * Math.sqrt(v),
    ]
  })
  // Hardly any light gets into the slot.
  const [c, s] = [Math.cos(turned), Math.sin(turned)]
  mesh.grid(6, 1, (u, v) => {
    const [a, b] = [(2 * u - 1) * SLOT[0], (2 * v - 1) * SLOT[1]]
    const p: Point = [x + a * c - b * s, y + a * s + b * c, 0]
    p[2] = middle + heightAt(HEAD, Math.abs(a)) + 0.06
    return [p, [0, 0, 1], 0, 0, 0]
  })
}
