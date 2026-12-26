import { Mesh } from '../../../geometry'
import { RIM } from './hat'
import { HALF, HEAD, HIGH, LOW, NOSE } from './painted'
import { spotOf, under, type Outline } from './turned'

const barrel: Outline = [
  [14, 200],
  [20.4, 201.4],
  [24, 205.4],
  [25.4, 212],
  [HEAD, 228],
  [25.4, 238],
  [25.1, 245],
  [24.6, 252],
]

/** His head, with his face on it. */
export function head() {
  const mesh = new Mesh()
  nose(mesh)
  return mesh.grid(28, barrel.length - 1, (u, v) => {
    const i = Math.round(v * (barrel.length - 1))
    const { spot, facing } = spotOf(barrel, i, (u * 2 - 1) * HALF)
    const open = under(spot[1], RIM - 2)
    return [spot, facing, u, 1 - (spot[1] - LOW) / (HIGH - LOW), open]
  })
}

/** A round one. */
function nose(mesh: Mesh) {
  mesh.grid(12, 6, (u, v) => {
    const [a, b] = [u * Math.PI * 2, (1 - v) * 1.75]
    const [x, y, z] = [
      Math.sin(b) * Math.cos(a),
      Math.sin(b) * Math.sin(a),
      Math.cos(b),
    ]
    return [
      [x * 3.7, 227 + y * 4, 27.2 + z * 4.6],
      [x, y, z],
      NOSE[0] + (NOSE[1] - NOSE[0]) * v,
      0.5,
    ]
  })
}
