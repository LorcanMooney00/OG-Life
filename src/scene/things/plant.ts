import { chance } from '../bricks/mosaic'
import type { Tone } from '../bricks/palette'
import { Mesh, place, type Point } from '../geometry'
import { BRICK, PLAIN } from '../shaders'
import { add, curve, leaf, tube, type Part } from './shapes'

const greens: [Tone, Tone][] = [
  ['vine1', 'vine2'],
  ['vine2', 'vine1'],
  ['vine0', 'vine1'],
  ['vine2', 'vine3'],
]
/** From the pot, over the edge of the shelf and down. */
const vines: Point[][] = [
  [
    [-30, 86, 10],
    [-68, 98, 30],
    [-92, 56, 62],
    [-104, 7, 104],
    [-107, 6, 141],
    [-108, -14, 149],
    [-100, -92, 142],
    [-114, -160, 144],
    [-104, -214, 142],
  ],
  [
    [34, 86, 14],
    [66, 100, 34],
    [84, 60, 66],
    [90, 7, 106],
    [94, 6, 141],
    [96, -14, 149],
    [90, -82, 142],
    [100, -128, 142],
  ],
  [
    [8, 86, 40],
    [20, 92, 66],
    [34, 40, 84],
    [44, 7, 112],
    [47, 6, 141],
    [48, -14, 149],
    [42, -66, 142],
  ],
]

/** A plant in a clay pot, with a few long stems that hang off the shelf. */
export function plant(): Part[] {
  const pot = new Mesh().lathe(
    [
      ...[
        [0, 0],
        [41, 0],
        [44, 3],
        [55, 72],
        [55, 72],
      ],
      ...[
        [60, 72],
        [60, 72],
        [62, 76],
        [62, 90],
        [60, 93],
      ],
      ...[
        [55, 93],
        [54, 88],
        [54, 80],
      ],
    ] as [number, number][],
    ...([0, 0, 0, 48] as const),
  )
  const green = new Mesh()
  const soil: [number, number][] = [
    [55, 83],
    [0, 85],
  ]
  add(green, (m) => m.lathe(soil, 0, 0, 0, 24), { tone: 'bark0' })
  let n = 0
  const grow = (at: Point, size: number, turn: number, tilt: number) => {
    const own = chance(++n, 3) - 0.5
    const to = place(at, size, own * 60, tilt + own * 24, turn)
    leaf(green, to, greens[Math.floor(chance(n, 8) * greens.length)])
  }
  for (const vine of vines) {
    const line = curve(vine, 7)
    add(green, (m) => tube(m, line, 1.5, 5), { tone: 'vine1' })
    for (let i = 4; i < line.length; i += 3) {
      const [x0, y0] = line[i - 1]
      const [x1, y1] = line[i]
      const along = (Math.atan2(x0 - x1, y1 - y0) * 180) / Math.PI
      const side = i % 2 ? 1 : -1
      const size = 47 - 19 * (i / line.length)
      grow(line[i], size, along + side * 48, 22)
    }
  }
  // The leaves over the pot, the ones at the back first and highest.
  for (const [count, wide, high, deep, spread] of [
    [7, 36, 84, -26, 76],
    [8, 46, 52, 2, 100],
    [7, 48, 18, 34, 128],
  ])
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1
      const at: Point = [
        t * wide + (chance(i, high) - 0.5) * 12,
        92 + high * (1 - 0.45 * t * t) * (0.8 + 0.3 * chance(high, i)),
        deep + chance(i, deep) * 14,
      ]
      const stem = curve(
        [[t * 20, 82, deep / 3], [t * 34, 100, deep / 2], at],
        5,
      )
      add(green, (m) => tube(m, stem, 1.4, 5), { tone: 'vine2' })
      grow(at, 50, -t * spread, high > 50 ? -4 : 20)
    }
  return [
    { mesh: pot, kind: PLAIN, colour: '#a75f43', grainScale: 0 },
    { mesh: green, kind: BRICK, art: 'tones' },
  ]
}
