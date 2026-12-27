import { at, made, mean, type Dot, type Dots, type Size } from './dots'
import type { Look, Screen } from './scene'

/**
 * How much of the wall there is in the picture of its light, from the left end of the board and
 * from its foot, for each `k`: up to the corner of the room, and past any board on the other
 * sides. still.css has the same numbers.
 */
const SHOWN = { left: 320, right: 2880, over: 1880, under: 320 }
/** Between them is the plaster: under the cornice, and over the rail. */
const PLASTER = { over: 1290, under: 118 }
/** How far each of its dots goes. All in it is soft. And how many are drawn for each of them, or
 * it would be full of the noise that hides the steps of the screen. */
const COARSE = 8
const FINE = 4
/** Lighter than that, and the relief of the plaster would get lost in white. */
const MOST = 250

export type Bare = {
  /** The colour of the wall there, without the board: so far to the right of its left end and
   * over its foot, for each `k`. */
  at: (x: number, height: number) => number[]
  /** The lightest that it is, and how much of that there is everywhere. */
  lightest: Dot
  light: Dots
}

/** The light on the wall as if the board weren't there, with the sun or without. */
export function bareWall(
  look: Look,
  k: number,
  { board: [, h] }: Screen,
  isSunny: boolean,
): Bare {
  const { left, right, over, under } = SHOWN
  const all = look({
    from: [-left * k, h - over * k],
    size: [(left + right) * k, (over + under) * k],
    dots: FINE / COARSE / k,
    ...{ parts: ['wall'], on: 'wall', isPlain: true },
    without: isSunny ? ['board'] : ['board', 'sun'],
  })
  const [wide, high] = [left + right, over + under].map((n) => n / COARSE)
  const small = made(wide, high, (x, y) =>
    mean(all, [x * FINE, y * FINE], [FINE, FINE]),
  )
  /** Past the plaster it is as light as where that ends. */
  const [first, last] = [PLASTER.over, -PLASTER.under].map(
    (height) => (over - height) / COARSE,
  )
  const seen = made(wide, high, (x, y) =>
    at(small, x, Math.round(Math.max(first, Math.min(last - 1, y)))),
  )
  const most = [0, 0, 0]
  seen.data.forEach((n, i) => {
    if (i % 4 < 3) most[i % 4] = Math.max(most[i % 4], n)
  })
  const lightest = most.map((n) => Math.min(MOST, n))
  return {
    at: (x, height) =>
      between(seen, [(x + left) / COARSE, (over - height) / COARSE]),
    lightest,
    light: made(wide, high, (x, y) => {
      const colour = at(seen, x, y)
      return lightest.map((n, c) => (255 * colour[c]) / n).concat(1)
    }),
  }
}

/** The colour in between the dots. The middle of the first of them is at a half. */
function between(from: Dots, [x, y]: Size) {
  const [i, s] = split(x - 0.5, from.wide)
  const [j, t] = split(y - 0.5, from.high)
  const row = (y: number) => {
    const [a, b] = [at(from, i, y), at(from, i + 1, y)]
    return [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * s)
  }
  const [a, b] = [row(j), row(j + 1)]
  return a.map((n, c) => n + (b[c] - n) * t)
}
function split(n: number, long: number): [whole: number, part: number] {
  const whole = Math.max(0, Math.min(long - 2, Math.floor(n)))
  return [whole, Math.max(0, Math.min(1, n - whole))]
}
