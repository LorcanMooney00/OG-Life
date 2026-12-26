import type { Mesh } from '../../geometry'

/** The side of something round that lies there, from its left end to its right: how far
 * along, how thick to there from its middle, and how much that corner is rounded off. */
export type Outline = [along: number, thick: number, round?: number][]

/** Whether the side goes on in the same direction there. */
function isStraight(...[a, b, c]: Outline) {
  const [x, y, u, v] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]]
  return Math.abs(x * v - y * u) < 0.02 * Math.hypot(x, y) * Math.hypot(u, v)
}

/** Rounds the corners off. A sharp one is there twice, as light changes at once there. */
export function smooth(outline: Outline): [number, number][] {
  return outline.flatMap(([x, y, round = 0], i) => {
    const [before, after] = [outline[i - 1], outline[i + 1]]
    if (!before || !after || (!round && isStraight(before, [x, y], after)))
      return [[x, y]] as [number, number][]
    if (!round)
      return [
        [x, y],
        [x, y],
      ] as [number, number][]
    const towards = ([a, b]: Outline[number]) => {
      const long = Math.hypot(a - x, b - y) || 1
      const part = Math.min(round / long, 0.5)
      return [x + (a - x) * part, y + (b - y) * part]
    }
    const [from, to] = [towards(before), towards(after)]
    // Nobody sees more of a small one.
    const steps = round > 1 ? 3 : round > 0.4 ? 2 : 1
    return Array.from({ length: steps + 1 }, (_, n) => {
      const t = n / steps
      const bend = (axis: 0 | 1) =>
        (1 - t) ** 2 * from[axis] +
        2 * t * (1 - t) * [x, y][axis] +
        t * t * to[axis]
      return [bend(0), bend(1)] as [number, number]
    })
  })
}

/** What a spot of it is made of, as the shader takes it, and how open it is. `a` is how
 * far round that is: 0 faces the reader, a quarter is up, and it ends at the back. */
export type Finish = (along: number, a: number) => [number, number, number]

/** Turns it on a lathe, lying along x. */
export function turned(
  mesh: Mesh,
  outline: Outline,
  finish: Finish,
  steps = 20,
) {
  const line = smooth(outline)
  const last = line.length - 1
  return mesh.grid(steps, last, (u, v) => {
    const i = Math.round(v * last)
    const [x, r] = line[i]
    const [before, after] = [line[Math.max(0, i - 1)], line[i + 1] ?? line[i]]
    const [run, rise] = [after[0] - before[0], after[1] - before[1]]
    const long = Math.hypot(run, rise) || 1
    const a = u - 0.5
    const [up, out] = [Math.sin(a * 2 * Math.PI), Math.cos(a * 2 * Math.PI)]
    return [
      [x, r * up, r * out],
      [-rise / long, (up * run) / long, (out * run) / long],
      ...finish(x, a),
    ]
  })
}
