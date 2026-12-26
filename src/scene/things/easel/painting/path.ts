export type Spot = [x: number, y: number]

/** Where each step of a stroke is and the way across it there, in four numbers. There are
 * thousands of them in a painting, so none of them is a list of its own. */
export type Path = Float32Array
/** How many steps it takes from one spot to the next. */
const STEPS = 4
/** How much the spot before, the two that it is between, and the one after count at each. */
const parts = Array.from({ length: STEPS }, (_, i) => {
  const t = i / STEPS
  const [t2, t3] = [t * t, t * t * t]
  return [2 * t2 - t - t3, 2 - 5 * t2 + 3 * t3, t + 4 * t2 - 3 * t3, t3 - t2]
})

/** A smooth line through a few spots. */
export function pathThrough(spots: Spot[]): Path {
  const last = (spots.length - 1) * STEPS
  const path = new Float32Array(4 * (last + 1))
  for (let i = 0; i < last; i++) {
    const n = Math.floor(i / STEPS)
    const [b, c] = [spots[n], spots[n + 1]]
    const [a, d] = [spots[n - 1] ?? b, spots[n + 2] ?? c]
    const [p, q, r, s] = parts[i % STEPS]
    path[4 * i] = (p * a[0] + q * b[0] + r * c[0] + s * d[0]) / 2
    path[4 * i + 1] = (p * a[1] + q * b[1] + r * c[1] + s * d[1]) / 2
  }
  path.set(spots[spots.length - 1], 4 * last)
  for (let i = 0; i <= last; i++) {
    const [from, to] = [4 * Math.max(0, i - 1), 4 * Math.min(last, i + 1)]
    const x = path[to] - path[from]
    const y = path[to + 1] - path[from + 1]
    const long = Math.hypot(x, y) || 1
    path[4 * i + 2] = -y / long
    path[4 * i + 3] = x / long
  }
  return path
}

/** Goes along it `off` to the side of its middle, from one part of it (0 is where it
 * begins, 1 where it ends) to another. */
export function trace(
  pen: CanvasRenderingContext2D,
  path: Path,
  off: number,
  from: number,
  to: number,
) {
  const last = path.length / 4 - 1
  const end = to * last
  for (let t = from * last, isFirst = true; ; t = Math.floor(t) + 1) {
    const now = Math.min(t, end)
    const i = 4 * Math.min(last - 1, Math.floor(now))
    const on = now - i / 4
    const x = path[i] + path[i + 2] * off
    const y = path[i + 1] + path[i + 3] * off
    const nextX = path[i + 4] + path[i + 6] * off
    const nextY = path[i + 5] + path[i + 7] * off
    if (isFirst) pen.moveTo(x + (nextX - x) * on, y + (nextY - y) * on)
    else pen.lineTo(x + (nextX - x) * on, y + (nextY - y) * on)
    if (now === end) return
    isFirst = false
  }
}
