import type { Mesh, Point } from '../../../geometry'

/** A lit pane: light that is the same all over it, so it has no halo itself. */
export function pane(mesh: Mesh, corners: Point[]) {
  const [a, b, c, d] = corners
  mesh.grid(1, 1, (u, v) => {
    const spot = v ? (u ? c : d) : u ? b : a
    return [spot, [0, 0, 1], (u - 0.5) * 0.3, (v - 0.5) * 0.3]
  })
}

/** The soft shine around one, facing the reader. */
export function glow(mesh: Mesh, [x, y, z]: Point, size: number) {
  mesh.grid(1, 1, (u, v) => {
    const [across, up] = [u * 2 - 1, v * 2 - 1]
    return [[x + across * size, y + up * size, z], [0, 0, 1], across, up]
  })
}

/** Light that falls on the snow, as far as it reaches. `up` is how high that lies. */
export function pool(
  mesh: Mesh,
  [x, z]: [x: number, z: number],
  size: number,
  up: (x: number, z: number) => number,
) {
  mesh.grid(4, 4, (u, v) => {
    const [across, along] = [u * 2 - 1, v * 2 - 1]
    const [px, pz] = [x + across * size, z + along * size]
    return [[px, up(px, pz) + 0.6, pz], [0, 1, 0], across, along]
  })
}
