import type { Mesh, Point } from '../../../geometry'

/** What is turned on a lathe, from its foot up: how far out it is, and how high. */
export type Outline = [out: number, y: number][]

/** Its front and both sides, since a shelf is never seen from behind. */
const FRONT = 1.3

/** How much light gets to a spot of it, past whatever stands out above and below that. */
function openAt(outline: Outline, i: number) {
  const [out, y] = outline[i]
  const hides = [0, 0]
  for (const [other, high] of outline) {
    if (other <= out || high === y) continue
    const way = high > y ? 1 : 0
    const steep = (other - out) / Math.hypot(other - out, high - y)
    hides[way] = Math.max(hides[way], steep)
  }
  return (1 - 0.8 * hides[1]) * (1 - 0.4 * hides[0])
}

/** Turns it, so that it stands on `at`. Whatever is so low that its far side can be seen has
 * to go all the way round (2). */
export function turned(
  mesh: Mesh,
  outline: Outline,
  [x, y, z]: Point,
  steps: number,
  round = FRONT,
) {
  const last = outline.length - 1
  const rows = outline.map(([out, up], i) => {
    const [a, b] = [outline[Math.max(0, i - 1)], outline[Math.min(last, i + 1)]]
    const [run, rise] = [b[1] - a[1], a[0] - b[0]]
    const long = Math.hypot(run, rise) || 1
    const open = openAt(outline, i)
    return { out, up, flat: run / long, lift: rise / long, open }
  })
  return mesh.grid(steps, last, (u, v) => {
    const { out, up, flat, lift, open } = rows[Math.round(v * last)]
    const turn = (u - 0.5) * round * Math.PI
    const [s, c] = [Math.sin(turn), Math.cos(turn)]
    return [
      [x + out * s, y + up, z + out * c],
      [s * flat, lift, c * flat],
      // Whatever marks the tool has left go all the way round.
      ...([0.3, up / 60, open] as const),
    ]
  })
}
