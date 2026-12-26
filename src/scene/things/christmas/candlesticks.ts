import { Mesh, STRIDE, type Point } from '../../geometry'
import { BRASS, BRICK } from '../../kinds'
import type { Part } from '../shapes'
import { gleam } from './candlesticks/gleam'
import { DEEP, sticks } from './candlesticks/stick'
import { turned } from './candlesticks/turned'
import { spots } from './fir'
import { fireOn, fires } from './fires'
import { firelit } from './lantern/flame'
import { sprig } from './sprig'
import { candle } from './wax'

/** Where each of them stands, how long its taper still is, and where wax has run down. */
const group: {
  at: Point
  high: number
  runs?: [turn: number, long: number][]
}[] = [
  {
    ...{ at: [-6, 0, -34], high: 104 },
    runs: [
      [0.9, 46],
      [0.2, 18],
    ],
  },
  { at: [57, 0, 8], high: 92 },
  {
    ...{ at: [-62, 0, 16], high: 78 },
    runs: [
      [-0.6, 30],
      [0.5, 14],
      [1.4, 40],
    ],
  },
]
/** Where the foot of each taper is, and where its wax ends. */
const feet = group.map(({ at: [x, y, z] }, i): Point => {
  const [, top] = sticks[i].at(-1)!
  return [x, y + top - DEEP, z]
})
const tops = feet.map(([x, y, z], i): Point => [x, y + group[i].high, z])

/** From the flame down. */
const WAX = spots(['wax0', 'wax0', 'wax2'])
/** How far behind them the wall is. */
const WALL = -178

/** Three brass candlesticks of one set, with tapers that are burning. */
export function candlesticks(): Part[] {
  const brass = new Mesh()
  const tones = new Mesh()
  const lights = tops.map(fireOn)
  group.forEach(({ at, high, runs }, i) => {
    const start = brass.data.length
    turned(brass, sticks[i], at, 22)
    gleam(brass, lights, start)
    candle(tones, {
      ...{ at: feet[i], high, runs, wide: [7.2, 6] },
      ...{ tones: WAX, deep: 170, glow: 3, low: 0.7 },
    })
  })
  for (const at of lights)
    firelit(tones, at, { bright: 3, near: 44, wrap: 0.4 })
  green(tones)
  return [
    { mesh: brass, kind: BRASS, colour: '#f4cd82', grainScale: 0.5 },
    { mesh: tones, kind: BRICK, art: 'tones' },
    ...fires(tops, { wall: WALL, onWall: 0.37, onShelf: 0.67 }),
  ]
}

/** A sprig of fir with a few berries, which lies before them. */
function green(mesh: Mesh) {
  const start = mesh.data.length
  sprig(mesh, {
    ...{ from: [70, 7, 56], to: [-18, 9, 54], long: 12, size: 4.6, seed: 3 },
    berries: [
      [30, 9, 64],
      [20, 6, 67],
      [39, 5, 68],
    ],
  })
  // The needles below lie flat on the shelf.
  for (let i = start + 1; i < mesh.data.length; i += STRIDE)
    mesh.data[i] = Math.max(0.8, mesh.data[i])
}
