import { Mesh, STRIDE } from '../../geometry'
import { GLASS } from '../../kinds'
import type { Part } from '../shapes'
import { rounded, type Outline } from './outline'

/** Its side, its neck, and up to its lip. */
export const GLASS_JAR = { round: 33, neck: 26.6, high: 111 }
/** How thick the floor of it is. */
export const FLOOR = 9
const { round, neck, high } = GLASS_JAR

/** From under it and round its heel. */
const heel: Outline = [
  [0, 1.8],
  [10, 1.8],
  [19, 1.8],
  [24, 0.6],
  [27, 0],
  [30.6, 1.2],
  [32.7, 4.6],
  [round, 8],
  [round, 11],
]
/** Its side goes straight up to here, and in over its shoulder to the thread for a lid. */
const shoulder: Outline = [
  [round, 64],
  [round, 67],
  [32.5, 72.5],
  [31.2, 78],
  [29.2, 83.4],
  [27.3, 87.6],
  [neck, 91],
  [neck, 94],
]
/** The rolled lip, over which one gets inside. */
const lip: Outline = [
  [neck, 105],
  [neck + 0.6, 105.7],
  [neck + 2, 106.6],
  [neck + 2.3, 108.4],
  [neck + 1.4, 110.3],
  [neck - 0.4, high],
  [neck - 2, 110],
]
/** And down again on the inside, to the floor. */
const within: Outline = [
  [neck - 2, 110],
  [neck - 2.4, 106],
  [neck - 2.4, 91],
  [26.3, 83.4],
  [28.9, 75.6],
  [30, 67],
  [30, 64],
]
const floor: Outline = [
  [30, 20],
  [30, 17],
  [29.2, 13],
  [26.6, 10],
  [23.4, FLOOR],
  [21, FLOOR],
]
/** Close enough together for the thread to be round. */
const neckline = Array.from({ length: 12 }, (_, i): Outline[number] => [
  neck,
  94 + (11 * (i + 1)) / 13,
])

const outside = [heel, shoulder, lip].map((line) => rounded(line))
outside.splice(2, 0, neckline)

const smooth = (t: number) => {
  const part = Math.min(1, Math.max(0, t))
  return part * part * (3 - 2 * part)
}

/** How far the thread stands out there. It climbs twice round the neck, and comes out of the
 * glass and goes back into it by and by. */
function thread(y: number, a: number) {
  let out = 0
  for (const before of [0, 1]) {
    const turns = before + a / (2 * Math.PI)
    const off = Math.abs(y - (96.2 + 3.9 * turns)) / 1.9
    const whole = smooth(turns * 5) * smooth((2 - turns) * 5)
    if (off < 1) out += 1.7 * whole * (1 - off * off) ** 2
  }
  return out
}

/** Turned round the middle like on a lathe, but for the thread. */
function turned(mesh: Mesh, line: Outline, winds?: typeof thread) {
  mesh.grid(52, line.length - 1, (u, v) => {
    const i = Math.round(v * (line.length - 1))
    const [r, y] = line[i]
    const before = line[Math.max(0, i - 1)]
    const after = line[Math.min(line.length - 1, i + 1)]
    const a = u * Math.PI * 2
    const out = winds?.(y, a) ?? 0
    const slope = winds ? (winds(y + 0.1, a) - winds(y - 0.1, a)) / 0.2 : 0
    const winding = winds
      ? (winds(y, a + 0.02) - winds(y, a - 0.02)) / 0.04 / Math.max(r, 1)
      : 0
    const run = after[1] - before[1]
    const rise = before[0] - after[0] - run * slope
    const aside = run * winding
    const length = Math.hypot(run, rise, aside) || 1
    const [sin, cos] = [Math.sin(a), Math.cos(a)]
    return [
      [(r + out) * sin, y, (r + out) * cos],
      [
        (sin * run - cos * aside) / length,
        rise / length,
        (cos * run + sin * aside) / length,
      ],
      u,
      v,
    ]
  })
}

/** How much glass there is to look through, from 1 to 2: most in its floor and its lip. */
const thick = (y: number) =>
  1 + Math.max(smooth((FLOOR + 3 - y) / 5), 0.7 * smooth((y - 104) / 3))

/** Clear glass. A `grainScale` of 2 tells the light that it is a jar, and `jar` in `clear`
 * says what it reads from each corner. */
export function glass(): Part {
  const mesh = new Mesh()
  turned(mesh, [...rounded(within), ...rounded(floor), [0, FLOOR]])
  const start = mesh.data.length
  turned(mesh, outside.flat(), thread)
  const { data } = mesh
  for (let i = 0; i < data.length; i += STRIDE) {
    const [x, y] = [data[i], data[i + 1]]
    data[i + 6] = 0.5 + x / (2.02 * round)
    data[i + 7] = y / high
    data[i + 8] = i < start ? -thick(y) : thick(y)
  }
  return { mesh, kind: GLASS, grainScale: 2 }
}
