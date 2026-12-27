import { between, colours } from './along'
import type { Bare } from './bare'
import {
  across,
  at,
  brightest,
  downwards,
  each,
  made,
  mean,
  relit,
  veil,
  type Dot,
  type Dots,
} from './dots'
import { TILE, type Look, type Screen } from './scene'

/** So much of the wall there is on each side of the board, and the rail of the panelling
 * is so far under it. still.css has the same numbers. */
const BESIDE = 240
const RAIL = 132
/** How the panelling under that is divided, for each `k`: how far down the floor is, how
 * wide a field, and where the first one begins. still.css has the same numbers. */
const FLOOR = 560
const FIELD = 520
const FIRST = -288
/** The light is in nine parts, too. Its corners go so far inside the board, as shadows
 * begin near there, and are as large as this for each dot. In between it hardly changes. */
const INSIDE = 120
const COARSE = 4
const FEW = 48
/** The relief of the plaster goes over into itself in this. */
const JOINT = 40
const FINE = 2

/** What each dot stands for along one side of the board: from where, and how much. */
function places(long: number): [from: number, size: number][] {
  const edge = (BESIDE + INSIDE) / COARSE
  const one = (long - 2 * INSIDE) / FEW
  return Array.from({ length: 2 * edge + FEW }, (_, i) => {
    if (i < edge) return [i * COARSE - BESIDE, COARSE]
    if (i < edge + FEW) return [INSIDE + (i - edge) * one, one]
    return [long - INSIDE + (i - edge - FEW) * COARSE, COARSE]
  })
}

/** What the lamp leaves of the colour of the wall along the board, if that weren't there. */
export const paintOf = (long: Look, k: number, { board: [, h] }: Screen) =>
  colours(long, k, {
    ...{ from: [0, h / 2], high: 30 },
    ...{ parts: ['wall'], on: 'wall', without: ['board', 'sun'] },
  })

/** What the board keeps off the wall around it of the light that is there without the sun. */
export function shadeOnWall(
  look: Look,
  k: number,
  { board: [w, h] }: Screen,
  bare: Bare,
) {
  const down = BESIDE + h + RAIL
  const plain = look({
    ...{ from: [-BESIDE, -BESIDE], size: [w + 2 * BESIDE, down], dots: 1 },
    ...{ parts: ['wall'], on: 'wall', without: ['sun'], isPlain: true },
  })
  const [columns, rows] = [places(w), places(h)]
  const isHidden = (i: number, j: number) =>
    columns[i][0] >= 0 &&
    columns[i][0] + columns[i][1] <= w &&
    rows[j][0] >= 0 &&
    rows[j][0] + rows[j][1] <= h
  return made(columns.length, rows.length, (i, j) => {
    if (isHidden(i, j)) return [0, 0, 0, 0]
    const [x, wide] = columns[i]
    // What there is under the rail is as light as what is right over it.
    const y = Math.min(rows[j][0], h + RAIL - 2 * COARSE)
    const size = [wide, rows[j][1]].map((n) => Math.max(COARSE, Math.round(n)))
    const seen = mean(
      plain,
      [Math.round(BESIDE + x), Math.round(BESIDE + y)],
      [size[0], Math.min(size[1], down - Math.round(BESIDE + y))],
    )
    const height = (h - y - rows[j][1] / 2) / k
    return veil(bare.at((x + wide / 2) / k, height), seen)
  })
}

/** The relief of the plaster in that colour. */
export function plasterOf(
  look: Look,
  k: number,
  { board: [, h] }: Screen,
  colour: Dot,
) {
  const long = TILE * k
  const [seen, plain] = [false, true].map((isPlain) =>
    look({
      ...{ from: [-JOINT, h - long - JOINT], dots: FINE },
      size: [long + JOINT, long + JOINT],
      ...{ parts: ['wall'], on: 'wall', isPlain },
      without: ['board', 'sun'],
    }),
  )
  const relief = each(seen, (dot, x, y) => {
    const all = at(plain, x, y)
    return [dot[0] / all[0], dot[1] / all[1], dot[2] / all[2], 1]
  })
  const tile = downwards(across(relief, JOINT * FINE), JOINT * FINE)
  const all = mean(tile)
  return each(tile, (dot) =>
    [0, 1, 2].map((c) => (dot[c] / all[c]) * colour[c]).concat(1),
  )
}

/** A strip of the panelling, from its rail down, that is the same all along and as light as
 * where the lamp is. Over it lies as much shade as on the wall there. */
export function panellingOf(
  look: Look,
  k: number,
  { board: [w, h] }: Screen,
  shade: Dots,
  paint: Dot[],
): Dots {
  const [wide, high] = [600, BESIDE - RAIL]
  const seen = look({
    ...{ from: [w / 2 - wide / 2, h + RAIL], size: [wide, high], dots: FINE },
    ...{ tilt: [0, 0.2], parts: ['panelling'], on: 'wall', isPlain: true },
  })
  const [, , , dark] = at(shade, shade.wide / 2, shade.high - 1)
  const [now, most] = [between(paint, w / 2 / k), brightest(paint)]
  return made(8, high * FINE, (_, y) => {
    const [r, g, b] = mean(seen, [0, y], [wide * FINE, 1])
    const all = now.map((n, c) => (n / most[c]) * (1 - dark))
    return [r / all[0], g / all[1], b / all[2], 1]
  })
}

/** One of its fields, which come again and again, from the rail down to the floor. It is as
 * light as if the lamp were right before it. */
export function fieldOf(
  look: Look,
  k: number,
  { board: [, h] }: Screen,
  paint: Dot[],
): Dots {
  const long = FIELD * k
  const from = FIRST * k + long - JOINT
  const seen = look({
    ...{ from: [from, h + RAIL], size: [long + JOINT, FLOOR * k], dots: FINE },
    ...{ tilt: [0, 0.1], parts: ['panelling'], on: 'wall', isPlain: true },
  })
  const most = brightest(paint)
  const even = each(seen, (dot, x) =>
    relit(dot, between(paint, (from + x / FINE) / k), most),
  )
  return across(even, JOINT * FINE)
}
