/** A picture: r, g and b from 0 to 255, and how much of it is there, from 0 to 1. */
export type Dots = { wide: number; high: number; data: Float32Array }
export type Dot = ArrayLike<number>
export type Size = [wide: number, high: number]

/** A new one, which `dot` says all the dots of. */
export function made(
  wide: number,
  high: number,
  dot: (x: number, y: number) => Dot,
): Dots {
  const data = new Float32Array(4 * wide * high)
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) data.set(dot(x, y), 4 * (y * wide + x))
  return { wide, high, data }
}
export const at = ({ wide, data }: Dots, x: number, y: number) =>
  data.subarray(4 * (y * wide + x), 4 * (y * wide + x) + 4)
export const mix = (a: Dot, b: Dot, t: number) =>
  Array.from(a, (n, i) => n + (b[i] - n) * t)
/** So many times as light. */
export const lit = ([r, g, b, a]: Dot, by: number) => [
  r * by,
  g * by,
  b * by,
  a,
]
/** As it would look if what is `now` all around it were as light as `then`. */
export const relit = ([r, g, b, a]: Dot, now: Dot, then: Dot) => [
  (r / now[0]) * then[0],
  (g / now[1]) * then[1],
  (b / now[2]) * then[2],
  a,
]

/** With each dot changed. */
export const each = (
  from: Dots,
  change: (dot: Dot, x: number, y: number) => Dot,
) => made(from.wide, from.high, (x, y) => change(at(from, x, y), x, y))

/** The mean colour in there, which is without the noise that hides the steps of the
 * screen. */
export function mean(
  from: Dots,
  [x, y] = [0, 0],
  [wide, high]: Size = [from.wide, from.high],
) {
  const sum = [0, 0, 0, 0]
  for (let j = y; j < y + high; j++)
    for (let i = x; i < x + wide; i++)
      at(from, i, j).forEach((n, c) => (sum[c] += n / wide / high))
  return sum
}

/** What is the same before black and before white. */
export const cutOut = (black: Dots, white: Dots) =>
  each(black, (a, x, y) => {
    const b = at(white, x, y)
    const seen = 1 - (b[0] - a[0] + b[1] - a[1] + b[2] - a[2]) / 765
    return seen < 0.004
      ? [0, 0, 0, 0]
      : [a[0] / seen, a[1] / seen, a[2] / seen, Math.min(1, seen)]
  })

/** The most that any of them has of each colour. */
export const brightest = (all: Dot[]) =>
  [0, 1, 2].map((c) => Math.max(...all.map((dot) => dot[c])))

/** What has to lie over one colour for it to look like another, as thin as it can be. */
export function veil(from: Dot, to: Dot) {
  const parts = [0, 1, 2].map((i) =>
    to[i] > from[i]
      ? (to[i] - from[i]) / (255 - from[i])
      : (from[i] - to[i]) / from[i],
  )
  const part = Math.max(...parts)
  const tone = (i: number) =>
    part ? Math.min(255, Math.max(0, from[i] + (to[i] - from[i]) / part)) : 0
  return [tone(0), tone(1), tone(2), part]
}

/** One over the other. */
export function overDot(a: Dot, b: Dot) {
  const rest = b[3] * (1 - a[3])
  const seen = a[3] + rest
  const tone = (i: number) => (seen ? (a[i] * a[3] + b[i] * rest) / seen : 0)
  return [tone(0), tone(1), tone(2), seen]
}
export const over = (top: Dots, below: Dots) =>
  each(top, (dot, x, y) => overDot(dot, at(below, x, y)))

/** Repeats across without a seam. What comes before it are the first `lead` dots, and its
 * end goes over into those. */
export function across(from: Dots, lead: number) {
  const wide = from.wide - lead
  return made(wide, from.high, (x, y) => {
    const t = Math.max(0, (x - (wide - lead) + 0.5) / lead)
    const here = at(from, x + lead, y)
    if (!t) return here
    return mix(here, at(from, x - (wide - lead), y), t * t * (3 - 2 * t))
  })
}
const turned = (from: Dots) =>
  made(from.high, from.wide, (x, y) => at(from, y, x))
/** The same downwards. */
export const downwards = (from: Dots, lead: number) =>
  turned(across(turned(from), lead))

/** Comes again without a seam where nothing comes before it, across or upwards. Its last dots
 * go over into the first ones, which one sees there as if in a mirror. */
export function endless(from: Dots, last: number, goesUp = false) {
  const { wide, high } = from
  return made(wide, high, (x, y) => {
    const t = Math.max(0, 1 - ((goesUp ? y : wide - 1 - x) + 0.5) / last)
    const here = at(from, x, y)
    if (!t) return here
    const first = goesUp ? at(from, x, high - 1 - y) : at(from, wide - 1 - x, y)
    return mix(here, first, t * t * (3 - 2 * t))
  })
}

/** Puts pictures into a larger one, at so many dots from its corner. */
export function together(
  [wide, high]: Size,
  parts: [from: Dots, x: number, y: number][],
) {
  const all = made(wide, high, () => [0, 0, 0, 0])
  for (const [from, left, top] of parts)
    for (let y = 0; y < from.high; y++)
      for (let x = 0; x < from.wide; x++)
        at(all, left + x, top + y).set(at(from, x, y))
  return all
}
