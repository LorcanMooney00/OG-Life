import { Mesh, STRIDE } from '../../../geometry'
import { chance } from '../fir'

/** How far out a flake may be, and what it stays out of, however it drifts: the
 * cabin and its roof, from the middle to either side, the back and the front. */
const REACH = 80
const CABIN = { side: 62, back: -44, front: 33 }

/** Fine snow in the air. Each flake is a dot in three corners, and `drift` lets it
 * fall: this only says where it starts and how it goes. */
export function flakes(count: number) {
  const mesh = new Mesh()
  const { data, corners } = mesh
  for (let i = 0, tried = 0; i < count; tried++) {
    const far = REACH * Math.sqrt(chance(tried, 1))
    const turn = chance(tried, 2) * Math.PI * 2
    const [x, z] = [Math.sin(turn) * far, Math.cos(turn) * far]
    const { side, back, front } = CABIN
    if (Math.abs(x) < side && z > back && z < front) continue
    i++
    // Most of them are very fine.
    const size = 0.42 + 0.7 * chance(tried, 3) ** 6
    const start = chance(tried, 4)
    const own = [chance(tried, 5) * 7, 0.7 + 0.6 * chance(tried, 6)]
    const shine = Math.min(1, chance(tried, 7) + (size > 0.8 ? 0.6 : 0))
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * Math.PI * 2
      corners.push(data.length / STRIDE)
      data.push(x, start, z, own[0], own[1], shine)
      data.push(2 * Math.sin(a), 2 * Math.cos(a), size)
    }
  }
  return mesh
}
