export type Outline = [radius: number, high: number][]

/** A smooth line through all of these, as glass and plastic have no sharp corners. */
export const rounded = (points: Outline, steps = 3): Outline =>
  points.flatMap((to, i) => {
    if (!i) return [to]
    const from = points[i - 1]
    const before = points[i - 2] ?? from
    const after = points[i + 1] ?? to
    return Array.from({ length: steps }, (_, n) => {
      const t = (n + 1) / steps
      const [r, h] = from.map((b, axis) => {
        const [a, c, d] = [before[axis], to[axis], after[axis]]
        const bend = 2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)
        return b + 0.5 * t * (c - a + t * bend)
      })
      return [Math.max(0, r), h] as [number, number]
    })
  })
