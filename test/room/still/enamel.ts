import { colourOf, colours, LONG } from './along'
import { mean, unveiled, veil, type Dot } from './dots'
import type { Look, Piece, Screen } from './scene'

/** How wide the frame is over the board, before its enamel begins, and how far that is in
 * the shade of it. */
const EDGE = 18
const DEEP = 28

/**
 * Where it is measured what the enamel mirrors: so many pixels to the right of the middle.
 * That goes by the middle of the board, as if the reader stood in front of that.
 */
export const ASIDE = [
  ...[-2500, -1800, -1300, -1000, -700, -450, -200],
  ...[0, 200, 450, 700, 1000, 1300, 1800, 2500],
]

/** From its top down to its foot. */
export const ROWS = [0, 0.25, 0.5, 0.75, 1]

/**
 * The enamel for a reader who is in front of it: its colours along the top without what it
 * mirrors, for which there is more of it on `long`, what that adds, and what it loses from
 * the top down. And its colour in the middle of all.
 */
export function enamelOf(
  look: Look,
  long: Look,
  { board: [w, h], size, top }: Screen,
  { k, eye }: { k: number; eye: number },
) {
  const inside = EDGE + DEEP
  const seen = (x: number, row: number, aside = 0) => {
    const y = inside + row * (h - 2 * inside)
    return {
      ...{ from: [x - 15, y - 10] as Piece['from'], high: 20 },
      ...{ parts: ['enamel' as const] },
      tilt: [aside, top + y - size[1] / 2].map((n) => n / eye) as Piece['tilt'],
    }
  }
  const middle = ROWS.map((row) => colourOf(look, seen(w / 2, row)))
  const down = middle.map((colour) => veil(middle[0], colour))
  // Whoever sees more of it than the screen shows goes there.
  const edge = size[0] / 2
  const mirrored = ASIDE.map((x) => {
    const aside = Math.max(-edge, Math.min(edge, x))
    const there = (row: number) => seen(LONG / 2 + x, row, aside)
    // It isn't the same further down, so this is what suits all of them.
    const all = ROWS.map((row, i) =>
      unveiled(colourOf(long, there(row)), down[i]),
    )
    const some = [0, 1, 2].map(
      (c) => all.reduce((sum, colour) => sum + colour[c], 0) / all.length,
    )
    return veil(colourOf(long, { ...there(0), isDull: true }), some)
  })
  const along = colours(long, k, { ...seen(inside + 15, 0), isDull: true })
  return { along, mirrored, down, middle: middle[2] }
}

/** What the frame takes of the light on enamel of that colour, at each dot that far from the
 * upper left corner of the board. */
export function shadeOn(
  look: Look,
  { board: [w, h], tilts }: Screen,
  plain: Dot,
) {
  const { side, up, down } = tilts
  const LONG = 60
  /** From the edge of one side inwards: how much of each colour is left. */
  const profile = (
    from: [x: number, y: number],
    isUpright: boolean,
    isBack: boolean,
    tilt: [number, number],
  ) => {
    const strip = look({
      ...{ from, tilt, dots: 2, parts: ['enamel'], isPlain: true },
      size: isUpright ? [DEEP, LONG] : [LONG, DEEP],
    })
    const lines = Array.from({ length: 2 * DEEP }, (_, i) => {
      const at = isBack ? 2 * DEEP - 1 - i : i
      return isUpright
        ? mean(strip, [at, 0], [1, 2 * LONG])
        : mean(strip, [0, at], [2 * LONG, 1])
    })
    const all = lines.at(-1)!
    return lines.map((line) => line.slice(0, 3).map((n, c) => n / all[c]))
  }
  const [x, y] = [w / 2 - LONG / 2, h / 2 - LONG / 2]
  const sides = [
    profile([EDGE, y], true, false, [-side, 0]),
    profile([w - EDGE - DEEP, y], true, true, [side, 0]),
    profile([x, EDGE], false, false, [0, up]),
    profile([x, h - EDGE - DEEP], false, true, [0, down]),
  ]
  return (x: number, y: number): Dot => {
    const from = [x, w - x, y, h - y].map((n) => Math.floor((n - EDGE) * 2))
    if (from.some((n) => n < 0)) return [0, 0, 0, 0]
    const left = [0, 1, 2].map((c) =>
      from.reduce((all, n, i) => all * (sides[i][n]?.[c] ?? 1), plain[c]),
    )
    return veil(plain, left)
  }
}
