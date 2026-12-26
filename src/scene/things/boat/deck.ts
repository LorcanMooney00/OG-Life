import { mix } from '../../easing'
import { place, type Mesh, type Point } from '../../geometry'
import { add } from '../shapes'
import { GRAIN, VARNISH } from './hull'
import { beam, fore, KEEL, sheer } from './lines'

/** From the stern to the stem, and how far the deck is below the rail. */
const [AFT, LONG] = [-86, fore(0) + 86]
const BELOW = 3.4
const deckAt = (x: number) => sheer((x - AFT) / LONG) - BELOW

/** The deck, and the inside of the rail on the far side. */
export function deck(mesh: Mesh) {
  const wide = (u: number) => beam(u) + KEEL
  mesh.grid(20, 1, (u, v) => [
    [AFT + LONG * u, sheer(u) - BELOW, wide(u) * (1 - 2 * v)],
    [0, 1, 0],
    ...([0, 0, 0.8] as const),
  ])
  mesh.grid(20, 1, (u, v) => [
    [AFT + LONG * u, sheer(u) - BELOW * v, -wide(u) + 0.4],
    [0, 0, 1],
    ...([0, 0, 1 - 0.6 * v] as const),
  ])
}

/** The cabin, from its back to its front, how high its roof is and half its width. */
const CABIN = [-40, 7]
const HIGH = 86.4
const HALF = 12
const round = 2.4

/** Its sides, with round corners. */
export function cabin(mesh: Mesh) {
  const [x0, x1] = CABIN
  const outline: [Point, Point][] = [
    [
      [x0, 0, HALF],
      [0, 0, 1],
    ],
    [
      [x1 - round, 0, HALF - 1],
      [0.1, 0, 1],
    ],
    [
      [x1 - round * 0.3, 0, HALF - 1 - round * 0.3],
      [0.7, 0, 0.7],
    ],
    [
      [x1, 0, HALF - 1 - round],
      [1, 0, 0.1],
    ],
    [
      [x1, 0, -HALF],
      [1, 0, 0],
    ],
  ]
  mesh.grid(outline.length - 1, 1, (u, v) => {
    const [[x, , z], facing] = outline[Math.round(u * (outline.length - 1))]
    const y = mix(deckAt(x) - 2, HIGH - 0.6, v)
    return [
      [x, y, z],
      facing,
      (x - z) / GRAIN[0],
      0.6 + y / GRAIN[1],
      VARNISH * mix(0.4, 1, v),
    ]
  })
}

/** Its roof, which stands out a little and is rounded from side to side. */
export function roof(mesh: Mesh) {
  const [x0, x1] = [CABIN[0] - 1, CABIN[1] + 1.4]
  mesh.grid(1, 10, (u, v) => {
    const a = (v - 0.5) * 2
    const edge = Math.abs(a) > 0.99
    const z = -a * (HALF + 1)
    const y = HIGH + (edge ? -1.2 : 2.6 * (1 - a * a))
    return [[mix(x0, x1, u), y, z], [0, edge ? 0 : 1, -a], 0, 0]
  })
  // Its front edge.
  mesh.grid(10, 1, (u, v) => {
    const a = (u - 0.5) * 2
    const y = HIGH + 2.6 * (1 - a * a)
    return [[x1, v ? y : HIGH - 1.2, a * (HALF + 1)], [1, 0.2, 0], 0, 0]
  })
}

/** Where its portholes are, on the side that one sees. */
const portholes = [-31, -18, -5].map((x): Point => [x, 81.6, HALF - 0.4])

const ring: [number, number][] = [
  [2.9, 0],
  [2.9, 0.9],
  [2.3, 1.3],
  [1.8, 0.9],
]
export function rims(mesh: Mesh) {
  for (const at of portholes)
    add(mesh, (m) => m.lathe(ring, 0, 0, 0, 14), { to: place(at, 1, 0, 90) })
}
export function lights(mesh: Mesh) {
  const pane: [number, number][] = [
    [2, 0.7],
    [0, 0.9],
  ]
  for (const at of portholes)
    add(mesh, (m) => m.lathe(pane, 0, 0, 0, 12), {
      ...{ tone: 'glass', to: place(at, 1, 0, 90) },
    })
}
