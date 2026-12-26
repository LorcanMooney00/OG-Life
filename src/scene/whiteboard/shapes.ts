import type { Pair, Place, Spot } from '../room/outline'

/**
 * The board as one sees it cut across, in pixels of the page. For the frame that is how
 * far in from its outer edge and how far out before the enamel, and for the ledge how
 * high up from there and how far out.
 */

/** How far the frame goes on beyond the edge of the board, and how much of it covers. */
export const OUT = 6
export const IN = 18
/** The wall is at least so far behind the enamel. All of it goes on to there. */
export const DEEP = 30

/** The walnut: a flat top with a round shoulder, a small cove, and a low bead. */
export const WALNUT: Spot[] = [
  [0, -DEEP],
  [0, 3.2],
  [0.7, 5.2],
  [2.4, 6.8],
  [5, 7.5],
  [8.8, 7.5],
  [10.5, 6.8],
  [11.3, 5.6],
  [12.2, 4.9],
  [13.5, 4.7],
  [15.1, 5.1],
  [16.8, 5.3],
  [18.5, 4.7],
  [19.6, 3.4],
  [20, 2.3],
]

/** The thin strip of brass that holds the enamel. */
export const STRIP: Spot[] = [
  [20, 1.3],
  [20, 2.9],
  [20.8, 3.5],
  [22.6, 3.2],
  [23.7, 1.5],
  [24, 0],
]

/** The ledge, from its lower edge at the wall over its round nose and the lip to where it
 * meets the frame. `LEDGE` says the same for those who lay something on it. */
export const RAIL: Spot[] = [
  [-26, -DEEP],
  [-26, 3],
  [-23, 5],
  [-17.4, 12],
  [-13.4, 22],
  [-11.6, 43],
  [-10.4, 47.5],
  [-8.8, 48.5],
  [-8.2, 50.4],
  [-6.6, 53],
  [-3.6, 54],
  [-0.6, 53],
  [1.2, 50.5],
  [1.4, 47.5],
  [0.4, 45],
  [-1.6, 42],
  [-1.6, 4.5],
  [0, 2],
]

export const flat = (spots: Spot[]) => spots.map(([a, b]): Pair => [a, b])

/** The same, only so much thicker. */
export const thicker = (places: Place[], by: number) =>
  places.map((place): Place => {
    const { at, way } = place
    return { ...place, at: [at[0] + way[0] * by, at[1] + way[1] * by] }
  })

/** The brass at the ends of the ledge: a plain piece that covers all of that. */
export const END: Spot[] = [
  [-27, -DEEP],
  [-27, 2],
  [-25, 7],
  [-18.5, 18],
  [-13.8, 32],
  [-11.5, 46],
  [-8.5, 53],
  [-4, 55.4],
  [0, 54],
  [2.2, 50],
  [2.4, 44],
  [2.4, 9],
  [0, 5],
]

/** How far along it one looks to see whether it is an edge. */
const AROUND = 1.3

/**
 * Adds how rubbed it is, as if a spot there were more than open: 1 more on a small round
 * edge, and nothing where it is flat or hollow.
 */
export const rubbed = (places: Place[]) =>
  places.map((place): Place => {
    const { far, open } = place
    const p = places.findLast((one) => one.far <= far - AROUND) ?? places[0]
    const q = places.find((one) => one.far >= far + AROUND) ?? places.at(-1)!
    const [[a, b], [c, d]] = [p.way, q.way]
    const turned = Math.atan2(b * c - a * d, a * c + b * d)
    const bent = turned / Math.max(q.far - p.far, AROUND)
    const more = Math.min(1, Math.max(0, bent / 0.22 - 0.35))
    return { ...place, open: open + more * open ** 4 }
  })

/** Leaves out the places between which hardly anything changes. An edge stays. */
export function fewer(places: Place[]) {
  const kept = [places[0]]
  for (let i = 1; i < places.length - 1; i++) {
    const [last, before, place, next] = [
      kept.at(-1)!,
      ...places.slice(i - 1, i + 2),
    ]
    const isEdge = Math.min(next.far - place.far, place.far - before.far) < 1e-6
    const [[a, b], [c, d]] = [last.way, next.way]
    if (
      isEdge ||
      a * c + b * d < 0.95 ||
      Math.abs(next.open - last.open) > 0.12 ||
      next.far - last.far > 6
    )
      kept.push(place)
  }
  return [...kept, places.at(-1)!]
}
