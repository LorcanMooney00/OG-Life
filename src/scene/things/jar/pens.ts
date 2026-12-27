import { Mesh, place, STRIDE, type Point } from '../../geometry'
import { add } from '../shapes'
import type { Ink } from './art'
import { FLOOR, GLASS_JAR } from './glass'
import { pen } from './pen'

/** Where the foot of each is, where it leans to, and which way its clip faces. They cross
 * each other in the jar, and each leans on its neck. The black one is wedged in a little
 * higher at the back, where nobody sees its foot. */
const pens: { ink: Ink; from: Point; to: Point; clip: number }[] = [
  { ink: 'black', from: [12, 16, -9.6], to: [-9.1, 191.4, -21.5], clip: -24 },
  { ink: 'green', from: [9.5, 10.2, 4.9], to: [21.6, 186, -3.9], clip: 34 },
  { ink: 'blue', from: [-2.9, 9.6, -0.8], to: [-26.1, 185, 2.1], clip: 12 },
  { ink: 'red', from: [-5.9, 9.6, 13.7], to: [7.8, 185, 17.9], clip: 44 },
]

/** Each of them, as it is by itself, and how it stands in the jar. */
export const standing = () =>
  pens.map(({ ink, from, to, clip }) => {
    const [x, y, z] = to.map((n, axis) => n - from[axis])
    const turnZ = (Math.atan2(-x, y) * 180) / Math.PI
    const turnX = (Math.asin(z / Math.hypot(x, y, z)) * 180) / Math.PI
    return { mesh: pen(ink), to: place(from, 1, clip, turnX, turnZ) }
  })

/** Four pens that lean on the neck of the jar. */
export function penSet() {
  const all = new Mesh()
  for (const { mesh, to } of standing()) add(all, (m) => m.join(mesh), { to })
  // What is dark on a pen by itself stays so among the others.
  const open = all.data.filter((_, i) => i % STRIDE === 8)
  shaded(all)
  open.forEach((n, i) => (all.data[i * STRIDE + 8] *= n))
  return all
}

/** How thick a pen counts that is in the way of the light. */
const THICK = 8.5

/** They keep the light from each other, most of all where they lean together in the neck and
 * down in the jar. How much is worked out from the lines through the middle of all four. */
function shaded({ data }: Mesh) {
  for (let i = 0; i < data.length; i += STRIDE) {
    const [x, y, z, ...facing] = data.subarray(i, i + 6)
    const others = pens
      .map(({ from, to }) => {
        // The spot on that line that is just as high, which is close enough to the nearest.
        const t = Math.max(0, (y - from[1]) / (to[1] - from[1]))
        const way = [0, 1, 2].map((n) => from[n] + (to[n] - from[n]) * t)
        const [a, c] = [way[0] - x, way[2] - z]
        return { far: Math.hypot(a, c) || 1, a, c }
      })
      .sort((one, other) => one.far - other.far)
      // The first one is the pen itself.
      .slice(1)
    let open = 1
    for (const { far, a, c } of others) {
      const faces = (a * facing[0] + c * facing[2]) / far
      // Round as it is, it also darkens what only just looks past it.
      const lost = Math.max(0, (faces + 0.25) / 1.25) * Math.min(1, THICK / far)
      open *= 1 - lost
    }
    const inside = Math.min(1, Math.max(0, (GLASS_JAR.high + 14 - y) / 44))
    const deep = Math.min(1, Math.max(0, 1 - (y - FLOOR) / 60))
    data[i + 8] = open * (1 - 0.3 * inside) * (1 - 0.3 * deep * deep)
  }
}
