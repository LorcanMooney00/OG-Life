import { STRIDE, type Mesh, type Point } from '../../geometry'

/** Something long and round that keeps the light off whatever is close to it. */
export type Stick = { from: Point; to: Point; radius: number }

/** Takes light from every spot that has one of these close in front of it. It makes nothing
 * new for any of them, as there are thousands. */
export function shade({ data }: Mesh, sticks: Stick[], most = 0.8) {
  for (const { from, to, radius } of sticks) {
    const [x, y, z] = from
    const [dx, dy, dz] = to.map((n, axis) => n - from[axis])
    const all = dx * dx + dy * dy + dz * dz
    for (let i = 0; i < data.length; i += STRIDE) {
      const ax = data[i] - x
      const ay = data[i + 1] - y
      const az = data[i + 2] - z
      const along = (ax * dx + ay * dy + az * dz) / all
      // The nearest of it, and a little towards its middle, as one sees all of it.
      const t = 0.15 + 0.7 * (along < 0 ? 0 : along > 1 ? 1 : along)
      const ex = dx * t - ax
      const ey = dy * t - ay
      const ez = dz * t - az
      const faces = ex * data[i + 3] + ey * data[i + 4] + ez * data[i + 5]
      if (faces <= 0) continue
      const far = ex * ex + ey * ey + ez * ez
      const near = Math.min(1, (radius * radius) / far)
      data[i + 8] *= 1 - (most * faces * near) / Math.sqrt(far)
    }
  }
}

/** Most light comes from the lamp's side, which makes round things round. */
export function lamp({ data }: Mesh) {
  for (let i = 0; i < data.length; i += STRIDE) {
    const lit = -0.42 * data[i + 3] + 0.25 * data[i + 4] + 0.87 * data[i + 5]
    data[i + 8] *= 0.62 + 0.38 * Math.max(0, Math.min(1, lit * 1.25))
  }
}
