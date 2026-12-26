import type { Mesh, Point } from '../../../geometry'
import { chance } from '../fir'
import type { Paint } from './colours'
import { flat, paint, skin } from './forms'
import { EAVE, RIDGE, ROOF_BACK, ROOF_FRONT, SLOPE } from './plan'

const top = RIDGE + 3
const chimney = { x: 21, z: -12, half: 6.2, low: 24, high: 55 }

/** Deep snow on the roof, round at its edges, and hanging over them. */
export function roof(mesh: Mesh) {
  const [out, deep] = [EAVE + 1.6, ROOF_FRONT - ROOF_BACK + 3]
  const at = (u: number, v: number): Point => {
    // From side to side, and from the front to the back.
    const across = u * 2 - 1
    const x = across * out
    const end = Math.min(v, 1 - v)
    const full = Math.sqrt(Math.min(1, 0.02 + end * 8))
    const edge = Math.sqrt(Math.max(0, 1 - Math.abs(across) ** 12))
    const heap =
      1 + 0.14 * Math.sin(x * 0.21 + v * 5) + 0.12 * Math.sin(x * 0.47)
    // The ridge is snowed over, so it is not sharp either.
    const slope = top - SLOPE * (Math.sqrt(x * x + 18) - 2.4)
    const sag = 1.1 * Math.sin(x * 0.42 + v * 9) * (1 - full)
    return [
      x,
      slope - 1.2 + sag + 6 * full * edge * heap,
      ROOF_FRONT + 1.6 - v * deep + 0.9 * Math.sin(x * 0.3) * (1 - full),
    ]
  }
  // It is thinnest at its edges, and palest.
  const pale = (u: number, v: number) =>
    1 + 0.7 * Math.exp(-14 * Math.min(v, 1 - v)) + 0.35 * Math.exp(-8 * u)
  paint(mesh, 'snow', (m) => skin(m, [30, 12], at, pale))
  // Icicles at the front, and a row of them along the right.
  for (let i = 0; i < 26; i++) {
    const right = i > 17
    const x = right
      ? out - 0.8
      : ((i + 0.5 * chance(i)) / 17.5 - 0.5) * 2 * EAVE
    const z = right
      ? ROOF_FRONT - 2 - (i - 18) * 5 - 3 * chance(i)
      : ROOF_FRONT + 0.8
    const y = top - SLOPE * Math.abs(x) + (right ? 0 : -1.4)
    if (!right && Math.abs(x) < 5) continue
    icicle(mesh, [x, y, z], 1.6 + 2.4 * chance(i, 2) ** 2)
  }
}

function icicle(mesh: Mesh, at: Point, long: number) {
  paint(mesh, 'frost', (m) =>
    m.lathe(
      [
        [0, -long],
        [0.75, 0],
      ],
      ...at,
      4,
    ),
  )
}

const stones: Paint[] = ['stone0', 'stone1', 'stone2']

/** Stones in rows on a flat wall, each a little round, with dark between them. */
export function masonry(
  mesh: Mesh,
  from: Point,
  [across, high]: [across: Point, high: number],
  {
    rows,
    long,
    seed,
    skip,
  }: {
    rows: number
    long: number
    seed: number
    skip?: (x: number, y: number) => boolean
  },
) {
  const wide = Math.hypot(across[0], across[2])
  const [dx, dz] = [across[0] / wide, across[2] / wide]
  const out: Point = [-dz, 0, dx]
  const row = high / rows
  paint(mesh, 'dark', (m) => flat(m, from, [across, [0, high, 0]], [4, 4]))
  for (let i = 0; i < rows; i++) {
    let at = -long * chance(i, seed) * 0.7
    for (let j = 0; at < wide - 0.4; j++) {
      const n = i * 13 + j
      const next = at + long * (0.7 + 0.7 * chance(n, seed + 1))
      const [l, r] = [Math.max(0, at) + 0.25, Math.min(wide, next) - 0.25]
      at = next
      if (r - l < 0.8 || skip?.((l + r) / 2, (i + 0.5) * row)) continue
      const tone = stones[Math.floor(chance(n, seed + 2) * 3)]
      paint(mesh, tone, (m) =>
        m.grid(1, 1, (u, v) => {
          const [x, y] = [u ? r : l, (i + v) * row + (v ? -0.25 : 0.25)]
          const [s, t] = [(u - 0.5) * 1.1, (v - 0.5) * 1.1]
          return [
            [
              from[0] + dx * x + out[0] * 0.6,
              from[1] + y,
              from[2] + dz * x + out[2] * 0.6,
            ],
            [out[0] + dx * s, t, out[2] + dz * s],
            ...([0, 0] as const),
          ]
        }),
      )
    }
  }
}

/** A chimney of stone, with snow on it. */
export function stack(mesh: Mesh) {
  const { x, z, half, low, high } = chimney
  const wall = { rows: 7, long: 4.6 }
  masonry(mesh, [x - half, low, z + half], [[2 * half, 0, 0], high - low], {
    ...wall,
    seed: 5,
  })
  masonry(mesh, [x + half, low, z + half], [[0, 0, -2 * half], high - low], {
    ...wall,
    seed: 9,
  })
  const cap = half + 1.6
  paint(mesh, 'snow', (m) =>
    skin(m, [6, 6], (u, v) => {
      const [a, b] = [u * 2 - 1, 1 - v * 2]
      const [p, q] = [
        a * Math.sqrt(1 - b * b * 0.3),
        b * Math.sqrt(1 - a * a * 0.3),
      ]
      const drop = Math.max(Math.abs(a), Math.abs(b)) ** 5
      return [x + p * cap * 1.12, high + 3.2 - 4 * drop, z + q * cap * 1.12]
    }),
  )
}
