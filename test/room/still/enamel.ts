import { colourOf, colours } from './along'
import { mean, veil, type Dot } from './dots'
import type { Look, Piece, Screen } from './scene'

/** How wide the frame is over the board, before its enamel begins, and how far that is in
 * the shade of it. */
export const EDGE = 18
export const DEEP = 28

/** From its top down to its foot. */
export const ROWS = [0, 0.25, 0.5, 0.75, 1]

/**
 * The enamel for a reader who is in front of it, and has nothing but walls behind them: its
 * colours along the top, for which there is more of it on `long`, and what it loses from
 * the top down. And its colours down the middle, over which `mirroredOf` has the rest.
 */
export function enamelOf(
  look: Look,
  long: Look,
  { board: [w, h], size, top }: Screen,
  { k, eye }: { k: number; eye: number },
) {
  const inside = EDGE + DEEP
  const seen = (x: number, row: number) => {
    const y = inside + row * (h - 2 * inside)
    return {
      ...{ from: [x - 15, y - 10] as Piece['from'], high: 20 },
      ...{ parts: ['enamel' as const], isDull: true },
      tilt: [0, (top + y - size[1] / 2) / eye] as Piece['tilt'],
    }
  }
  const middle = ROWS.map((row) => colourOf(look, seen(w / 2, row)))
  const down = middle.map((colour) => veil(middle[0], colour))
  return { along: colours(long, k, seen(inside + 15, 0)), down, middle }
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
