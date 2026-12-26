export type Pair = [number, number]

/**
 * A spot on the outline of a moulding, as one sees it from its end: how far across it
 * is, to the left of the way that the moulding goes, and how far out towards the
 * reader. The wood is on the right of the outline. With a `bend` the way on to the next
 * spot is round: it swells if that is more than 0 and is hollow if it is less. 1 is
 * half a circle. A spot that is there twice is an edge that stays sharp.
 */
export type Spot = [across: number, out: number, bend?: number]
/** The bend of a quarter of a circle. */
export const QUARTER = Math.SQRT2 - 1

/** A place on the finished outline: where it is, which way it faces, how far along the
 * outline that is, and how open it is to light. */
export type Place = { at: Pair; way: Pair; far: number; open: number }
type Bit = Pick<Place, 'at' | 'way'>

/** What is round is made of straight parts that turn by no more than this. */
const TURN = 0.24
/** Where parts meet at less than this, there is no edge between them. */
const EDGE = 0.09
/** How much the light may change between two places without another one there. */
const CLOSE = 0.012
/** So often a part is halved for that at the most. */
const HALVES = 7
/** Right in a corner one looks along its other side and not at it. So the light there is
 * that of this much further in. */
const IN = 0.02

const between = (a: Pair, b: Pair, t: number): Pair => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
]
const apart = (a: Pair, b: Pair) => Math.hypot(b[0] - a[0], b[1] - a[1])
/** The same way, but one long. */
export function one([x, y]: Pair): Pair {
  const long = Math.hypot(x, y) || 1
  return [x / long, y / long]
}
const angle = (a: Pair, b: Pair) =>
  Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])))

/** The way from one spot to the next. */
function part([a, b, bend = 0]: Spot, [c, d]: Spot): Bit[] {
  const long = Math.hypot(c - a, d - b) || 1
  const [x, y] = [(c - a) / long, (d - b) / long]
  if (!bend) {
    const way: Pair = [-y, x]
    return [
      { at: [a, b], way },
      { at: [c, d], way },
    ]
  }
  const half = 2 * Math.atan(Math.abs(bend))
  // It turns around a point on its right, or on its left if it is hollow.
  const radius = (long / 2 / Math.sin(half)) * Math.sign(bend)
  const off = radius * Math.cos(half)
  const middle = [(a + c) / 2 + y * off, (b + d) / 2 - x * off]
  const count = Math.max(2, Math.ceil((2 * half) / TURN))
  return Array.from({ length: count + 1 }, (_, i) => {
    const turned = half * ((2 * i) / count - 1)
    const [s, c] = [Math.sin(turned) * Math.sign(bend), Math.cos(turned)]
    const way: Pair = [x * s - y * c, y * s + x * c]
    return {
      at: [middle[0] + way[0] * radius, middle[1] + way[1] * radius],
      way,
    }
  })
}

const length = (bits: Bit[]) =>
  bits.reduce((sum, bit, i) => sum + (i && apart(bits[i - 1].at, bit.at)), 0)

/** Takes so much off its start. */
function without(bits: Bit[], off: number): Bit[] {
  for (let i = 1; i < bits.length; i++) {
    const [p, q] = [bits[i - 1], bits[i]]
    const long = apart(p.at, q.at)
    if (off < long) {
      const t = off / long
      const at = between(p.at, q.at, t)
      return [{ at, way: one(between(p.way, q.way, t)) }, ...bits.slice(i)]
    }
    off -= long
  }
  return bits.slice(-1)
}

/** A worn edge, from one part around the corner to the next. */
function worn(p: Bit, corner: Pair, q: Bit): Bit[] {
  const count = Math.max(2, Math.ceil(angle(p.way, q.way) / TURN))
  return Array.from({ length: count - 1 }, (_, i) => {
    const t = (i + 1) / count
    const [a, b] = [between(p.at, corner, t), between(corner, q.at, t)]
    return { at: between(a, b, t), way: one([a[1] - b[1], b[0] - a[0]]) }
  })
}

/** All of it, with its edges worn off by so much. An edge that is left has two places. */
function traced(spots: Spot[], soft: number): Bit[] {
  const parts: Bit[][] = []
  const sharp = new Set<number>()
  spots.slice(1).forEach((spot, i) => {
    const [[a, b], [c, d]] = [spots[i], spot]
    if (a === c && b === d) sharp.add(parts.length)
    else parts.push(part(spots[i], spot))
  })
  const longest = parts.map((bits) => length(bits) * 0.45)
  const bits: Bit[] = []
  parts.forEach((next, i) => {
    const last = bits.at(-1)
    if (!last) return bits.push(...next)
    const turn = angle(last.way, next[0].way)
    if (turn < EDGE) return bits.push(...next.slice(1))
    const off = sharp.has(i) ? 0 : Math.min(soft, longest[i - 1], longest[i])
    if (off <= 0) return bits.push(...next)
    const before = parts[i - 1].length
    const old = bits.splice(-before).reverse()
    bits.push(...without(old, off).reverse())
    const rest = without(next, off)
    bits.push(...worn(bits.at(-1)!, next[0].at, rest[0]), ...rest)
    parts[i] = rest
  })
  return bits
}

/** What is hidden from a spot, as pairs of from where to where, in order. */
const hidden: number[] = []
/** What is closer than this to the face itself hides nothing. */
const NEAR = 1e-4

/**
 * How much of what it faces is open to the room, from 0 to 1, if all this goes on for
 * ever. What is far to its side counts for little, as the light from there does. This
 * takes most of the time that a moulding needs, so it does without any lists.
 */
export function openness({ at, way }: Bit, lines: Pair[][]) {
  const x = at[0]
  const y = at[1]
  const a = way[0]
  const b = way[1]
  let count = 0
  for (const line of lines) {
    // Every spot as how far along the face it is, and how far before it.
    let lastU = 0
    let lastV = 0
    for (let i = 0; i < line.length; i++) {
      const dx = line[i][0] - x
      const dy = line[i][1] - y
      const u = dx * b - dy * a
      const v = dx * a + dy * b
      let p = lastU
      let up = lastV
      lastU = u
      lastV = v
      if (!i || (up <= NEAR && v <= NEAR)) continue
      let q = u
      let far = v
      // Only the part of it that is before the face.
      if (up < NEAR) {
        p += ((q - p) * (NEAR - up)) / (far - up)
        up = NEAR
      } else if (far < NEAR) {
        q += ((p - q) * (NEAR - far)) / (up - far)
        far = NEAR
      }
      p /= Math.sqrt(p * p + up * up)
      q /= Math.sqrt(q * q + far * far)
      const from = p < q ? p : q
      let j = count
      for (; j && hidden[j - 2] > from; j -= 2) {
        hidden[j] = hidden[j - 2]
        hidden[j + 1] = hidden[j - 1]
      }
      hidden[j] = from
      hidden[j + 1] = p < q ? q : p
      count += 2
    }
  }
  let open = 0
  let from = -1
  for (let j = 0; j < count; j += 2) {
    if (hidden[j] > from) open += hidden[j] - from
    if (hidden[j + 1] > from) from = hidden[j + 1]
  }
  return (open + Math.max(0, 1 - from)) / 2
}

/** What each outline came to when it was last asked for. */
const known = new WeakMap<
  Spot[],
  { soft: number; beside?: Pair[][]; places: Place[] }
>()

/**
 * The places that an outline is drawn with. `soft` is how far its edges are worn off: a
 * little for a planed edge, and a lot, like 99, to have one smooth curve along all the
 * spots. `beside` is what else is there to take light from it, as one sees that from
 * the same end. An outline that goes around many frames is only worked out once, if it
 * is the same list every time.
 */
export function placesOf(spots: Spot[], soft = 0, beside?: Pair[][]): Place[] {
  const last = known.get(spots)
  if (last?.soft === soft && last.beside === beside) return last.places
  const places = worked(spots, soft, beside)
  known.set(spots, { soft, beside, places })
  return places
}

/** Finds those places, with more of them where the light changes. */
function worked(spots: Spot[], soft: number, beside: Pair[][] = []) {
  const bits = traced(spots, soft)
  const lines = [bits.map(({ at }) => at), ...beside]
  const lit = (bit: Bit, from = bit.at) => ({
    ...bit,
    ...{ far: 0, open: openness({ at: from, way: bit.way }, lines) },
  })
  /** An edge is part of what comes before it and of what comes after it. */
  const inwards = (i: number) => {
    const { at } = bits[i]
    const [before, after] = [bits[i - 1]?.at, bits[i + 1]?.at]
    const isLast = after && apart(at, after) < IN
    const isFirst = before && apart(at, before) < IN
    const to = isLast ? before : isFirst ? after : undefined
    return to ? between(at, to, Math.min(0.5, IN / (apart(at, to) || 1))) : at
  }
  const finer = (p: Place, q: Place, left: number): Place[] => {
    const middle = lit({
      at: between(p.at, q.at, 0.5),
      way: one(between(p.way, q.way, 0.5)),
    })
    if (!left || Math.abs(middle.open - (p.open + q.open) / 2) < CLOSE)
      return []
    return [
      ...finer(p, middle, left - 1),
      middle,
      ...finer(middle, q, left - 1),
    ]
  }
  const places: Place[] = []
  bits.forEach((bit, i) => {
    const [last, next] = [places.at(-1), lit(bit, inwards(i))]
    if (last && angle(last.way, next.way) < 1e-3)
      places.push(...finer(last, next, HALVES))
    places.push(next)
  })
  for (let i = 1; i < places.length; i++)
    places[i].far = places[i - 1].far + apart(places[i - 1].at, places[i].at)
  return places
}
