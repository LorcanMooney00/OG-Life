import type { Mesh } from '../geometry'

/** Where the lines of a net go: from each place on in steps of so much at the most, up to
 * where the next one begins. The last one only ends it. */
export function lines(...places: [from: number, step: number][]) {
  const all = [places[0][0]]
  places.slice(1).forEach(([to], i) => {
    const from = all.at(-1)!
    const count = Math.ceil((to - from) / places[i][1] - 1e-6)
    for (let n = 1; n <= count; n++) all.push(from + ((to - from) * n) / count)
  })
  return all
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
