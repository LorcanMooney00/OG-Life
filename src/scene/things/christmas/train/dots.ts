import type { Mesh, Point } from '../../../geometry'

/** Small dots in rows on a parcel, on the two sides of it that one sees. */
export function dots(mesh: Mesh, [w, h, d]: Point) {
  const apart = 6.4
  for (const [wide, facing] of [
    [w, [0, 0, 1]],
    [d, [1, 0, 0]],
  ] as [number, Point][])
    for (let row = 0; row * apart < h * 2 - 14; row++)
      for (let i = -4; i <= 4; i++) {
        const x = (i + (row % 2) / 2) * apart
        if (Math.abs(x) > wide / 2 - 2) continue
        const y = 6 + (row * apart) / 2
        mesh.grid(1, 3, (u, v) => {
          const a = v * Math.PI * (u ? 1 : -1)
          const [s, t] = [x + 0.8 * Math.cos(a), y + 0.8 * Math.sin(a)]
          const at: Point = facing[2]
            ? [s, t, d / 2 + 0.25]
            : [w / 2 + 0.25, t, s]
          return [at, facing, 0, 0]
        })
      }
}
