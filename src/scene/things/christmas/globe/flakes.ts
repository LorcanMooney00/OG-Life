import { Mesh, STRIDE } from '../../../geometry'
import { ROOM } from '../../../snow/drift'
import { chance } from '../fir'
import { groundAt } from './ground'

/**
 * Fine snow in the air, around the middle of the glass. Each flake is a dot in
 * three corners, and `drift` lets it fall: this only says where it does so and in
 * what way. All of them are before the cabin and the trees.
 */
export function flakes(count: number) {
  const mesh = new Mesh()
  const { data, corners } = mesh
  for (let i = 0, tried = 0; i < count; tried++) {
    const x = (chance(tried, 1) * 2 - 1) * (ROOM - 2)
    const deep = Math.sqrt(ROOM * ROOM - x * x)
    const z = deep * 0.86 * chance(tried, 2) ** 1.4
    const low = groundAt(x, z) + 1
    const high = Math.sqrt(ROOM * ROOM - x * x - z * z)
    // As many as there is room for, so that they are equally close everywhere.
    if (chance(tried, 3) > (high - low) / (ROOM + 40)) continue
    i++
    // Most of them are very fine. The large ones are bright, and sink faster.
    const size = 0.42 + 0.7 * chance(tried, 4) ** 6
    const quick = 0.65 + 0.45 * chance(tried, 5) + (size - 0.42) * 0.6
    const shine = Math.min(1, chance(tried, 6) + (size > 0.8 ? 0.6 : 0))
    // Before the room only every other one and none that is large, or nobody would
    // see what is in there. The rest end on the roof.
    const isShort = size > 0.62 || chance(tried, 9) > 0.55
    for (let j = 0; j < 3; j++) {
      corners.push(data.length / STRIDE)
      data.push(x, chance(tried, 7), z)
      data.push(
        chance(tried, 8) * 7,
        quick,
        shine,
        size,
        low,
        isShort ? 0.5 : 1,
      )
    }
  }
  return mesh
}
