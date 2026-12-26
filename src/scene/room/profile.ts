import { STRIDE, type Mesh, type Point } from '../geometry'
import { one, placesOf, type Pair, type Place, type Spot } from './outline'

/** Where a path turns by more than this, there is a mitre with an edge. Otherwise it is
 * round, and is lit that way. */
const ROUND = 0.6

type Way = {
  /** How far out from the wall that the outline begins, which is where the wall is. */
  z?: number
  /** Whether it goes back to where it began, as a frame does. */
  closed?: boolean
  /** How far its edges are worn off. */
  soft?: number
  /** After how much of it a texture begins anew, along and across, and where. */
  grain?: Pair
  shift?: Pair
  /** What else takes light from it, as one sees that from its end. */
  beside?: Pair[][]
  /** Whether it can be seen from its ends, which are flat then. */
  ends?: boolean
}

/** The triangles that a flat outline is made of, as three spots each. */
function filled(spots: Pair[]): Pair[] {
  const left = [...spots]
  const all: Pair[] = []
  const turn = (a: Pair, b: Pair, c: Pair) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  while (left.length > 2) {
    const count = left.length
    // One after the other the corners are cut off that have nothing else in them.
    const i = left.findIndex((b, i) => {
      const [a, c] = [left[(i + count - 1) % count], left[(i + 1) % count]]
      if (turn(a, b, c) >= 0) return false
      return !left.some(
        (p) =>
          p !== a &&
          p !== b &&
          p !== c &&
          turn(a, b, p) < 0 &&
          turn(b, c, p) < 0 &&
          turn(c, a, p) < 0,
      )
    })
    const at = Math.max(0, i)
    if (i >= 0)
      all.push(left[(at + count - 1) % count], left[at], left[(at + 1) % count])
    left.splice(at, 1)
  }
  return all
}

/**
 * Adds a moulding to a mesh: an `outline`, as one sees it from the end, that goes all
 * along a path on the wall, with mitres where that turns. Along a path that goes to the
 * right, across is up. Around a frame, with its corners as `rectangle` has them, it is
 * from the edge inwards. Every corner of it gets its normal, a texture position along
 * and across, and how open it is to light.
 */
export function mould(
  mesh: Mesh,
  outline: Spot[],
  path: Pair[],
  {
    z = 0,
    closed = false,
    soft = 0,
    grain = [1, 1],
    shift = [0, 0],
    beside,
    ends = false,
  }: Way = {},
) {
  const { data, corners } = mesh
  const places = placesOf(outline, soft, beside)
  const count = path.length
  const legs = closed ? count : count - 1
  const ways = Array.from({ length: legs }, (_, i) => {
    const [a, b] = [path[i], path[(i + 1) % count]]
    return one([b[0] - a[0], b[1] - a[1]])
  })
  const wayOf = (i: number) => (closed ? ways[(i + legs) % legs] : ways[i])
  /** What is one across where two parts of the path meet, and whether that is round. */
  const joint = (p: Pair | undefined, q: Pair | undefined) => {
    const [[a, b], [c, d]] = [p ?? q!, q ?? p!]
    const even = 1 + a * c + b * d
    const off: Pair = [-(b + d) / even, (a + c) / even]
    return { off, isRound: Math.acos(Math.min(1, even - 1)) < ROUND }
  }

  const put = (p: Point, n: Point, u: number, v: number, open: number) => {
    data.push(...p, ...n, u, v, open)
  }
  let far = 0
  for (let i = 0; i < legs; i++) {
    const [from, to] = [path[i], path[(i + 1) % count]]
    const [x, y] = ways[i]
    const sides = [
      { spot: from, ...joint(wayOf(i - 1), ways[i]) },
      { spot: to, ...joint(ways[i], wayOf(i + 1)) },
    ]
    const first = data.length / STRIDE
    for (const { at, way, far: down, open } of places)
      for (const { spot, off, isRound } of sides) {
        const p: Pair = [spot[0] + off[0] * at[0], spot[1] + off[1] * at[0]]
        const [a, b] = isRound ? one(off) : [-y, x]
        const along = far + (p[0] - from[0]) * x + (p[1] - from[1]) * y
        put(
          [...p, z + at[1]],
          [a * way[0], b * way[0], way[1]],
          along / grain[0] + shift[0],
          down / grain[1] + shift[1],
          open,
        )
      }
    for (let j = 1; j < places.length; j++) {
      // An edge has two places at one spot, with nothing between them.
      if (places[j].far - places[j - 1].far < 1e-6) continue
      const a = first + 2 * j - 2
      corners.push(a, a + 1, a + 3, a, a + 3, a + 2)
    }
    if (ends && !closed) {
      if (!i) close(mesh, places, from, [x, y], -1, z)
      if (i === legs - 1) close(mesh, places, to, [x, y], 1, z)
    }
    far += Math.hypot(to[0] - from[0], to[1] - from[1])
  }
  return mesh
}

/** The flat end of a moulding, which is the first of it or the last. */
function close(
  { data, corners }: Mesh,
  places: Place[],
  [x, y]: Pair,
  [a, b]: Pair,
  side: number,
  z: number,
) {
  const spots = places
    .filter(({ far }, i) => !i || far > places[i - 1].far)
    .map(({ at }) => at)
  for (const [across, out] of filled(spots)) {
    corners.push(data.length / STRIDE)
    data.push(x - b * across, y + a * across, z + out)
    data.push(a * side, b * side, 0, across, out, 1)
  }
}
