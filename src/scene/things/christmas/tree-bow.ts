import type { Tone } from '../../bricks/palette'
import { Mesh, type Point } from '../../geometry'
import { add, curve } from '../shapes'

/** A piece of ribbon: where it goes, how wide it is there, and which way across. */
type Ribbon = {
  line: Point[]
  wide: number[]
  across: Point
  tone: Tone
  /** Cut to a point inwards at its end. */
  cut?: boolean
}
const STEPS = 4

/** Satin, a little rounded across, and darker where it is gathered. */
function ribbon(mesh: Mesh, { line, wide, across, tone, cut }: Ribbon) {
  const all = curve(line, STEPS)
  const last = all.length - 1
  const most = Math.max(...wide)
  const [p, q, r] = across
  add(
    mesh,
    (m) =>
      m.grid(2, last, (u, v) => {
        const i = Math.round(v * last)
        const [a, b] = [all[Math.max(0, i - 1)], all[Math.min(last, i + 1)]]
        const [x, y, z] = b.map((n, axis) => n - a[axis])
        const n = [y * r - z * q, z * p - x * r, x * q - y * p]
        const long = (Math.hypot(...n) || 1) * (n[2] < 0 ? -1 : 1)
        const at = Math.min(wide.length - 2, Math.floor(i / STEPS))
        const size = wide[at] + (wide[at + 1] - wide[at]) * (i / STEPS - at)
        const side = u * 2 - 1
        const back = cut && i === last && !side ? 0.8 : 0
        return [
          all[i].map(
            (m, axis) =>
              m +
              (across[axis] * side * size) / 2 +
              (axis === 1 ? back * size : 0),
          ) as Point,
          n.map(
            (m, axis) => (m / long) * 0.85 + across[axis] * side * 0.5,
          ) as Point,
          ...([0, 0] as const),
          0.35 + 0.65 * (size / most) ** 2,
        ]
      }),
    { tone },
  )
}

/** A bow with its knot here, on something this far round. */
export function bow(mesh: Mesh, [x, y, z]: Point, round: number) {
  const band: [number, number][] = [
    [round, y - 4],
    [round + 1.2, y - 2.6],
    [round + 1.2, y + 2.6],
    [round, y + 4],
  ]
  add(mesh, (m) => m.lathe(band, x, 0, z - round - 3, 24), { tone: 'garnet' })
  for (const side of [-1, 1]) {
    const to = ([a, b, c]: number[]): Point => [x + side * a, y + b, z + c]
    ribbon(mesh, {
      line: [
        [1, -1, 2],
        [6, -9, 11],
        [10, -20, 19],
        [15, -30, 19],
      ].map(to),
      ...{ wide: [4, 8, 9.5, 10], across: [0.94, side * 0.34, 0], cut: true },
      tone: 'garnet',
    })
    // Round the back of the loop first, and then over its front.
    const loop = [
      [0, 0, 0],
      [14, 4, 1],
      [25, 5, 3],
      [26, 4, 7],
      [14, 2, 10],
      [0, 0, 4],
    ]
    ribbon(mesh, {
      line: loop.map(to),
      ...{ wide: [4, 11, 14, 13, 11, 4], across: [side * -0.12, 0.99, 0] },
      tone: 'ruby',
    })
  }
  const knot: [number, number][] = [
    [2, -5],
    [4.4, -3.6],
    [5, 0],
    [4.4, 3.6],
    [2, 5],
  ]
  add(mesh, (m) => m.lathe(knot, x, y, z + 2, 10), { tone: 'ruby' })
}
