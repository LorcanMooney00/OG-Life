import type { Stone } from '../../lib/bricks/stones'
import { facing, WIDE } from './frame'
import {
  blossom,
  chance,
  inOrder,
  limb,
  mosaic,
  type Patch,
  type Spot,
} from './mosaic'
import type { Tone } from './palette'
import type { Builder } from './pieces'

const LAND = 8
const flat = (...tones: Tone[]): Patch => ({ tones, high: 0.4 })
/** What the light is like: the sky from the horizon up, the sun, and the lake. */
type Light = { sky: Patch[]; sun: Patch; glitter: Patch; water?: Patch }
const moods = {
  dusk: {
    sky: [
      flat('dusk0'),
      flat('dusk1', 'dusk0'),
      flat('dusk2', 'dusk1'),
      flat('dusk3', 'dusk2'),
      flat('dusk4', 'dusk3'),
      flat('dusk5', 'dusk4'),
    ],
    sun: { ...flat('gold1', 'gold0'), high: 0.6, longest: 4 },
    glitter: { ...flat('dusk0', 'lake3', 'dusk1'), longest: 3 },
  },
  dawn: {
    sky: [
      flat('dawn2', 'dusk0'),
      flat('dawn1', 'dawn2'),
      flat('dawn0', 'dawn1'),
      flat('noon0', 'dawn0'),
      flat('noon1', 'noon0'),
      flat('noon1'),
    ],
    sun: { ...flat('dusk1', 'dusk0'), high: 0.6, longest: 4 },
    glitter: { ...flat('dusk0', 'lake3', 'dawn1'), longest: 3 },
  },
  noon: {
    sky: [
      flat('noon0'),
      flat('noon0', 'noon1'),
      flat('noon1'),
      flat('noon2', 'noon1'),
      flat('noon2'),
      flat('noon3', 'noon2'),
    ],
    sun: { ...flat('gold1', 'cream'), high: 0.6, longest: 4 },
    glitter: { ...flat('noon0', 'lake3', 'cream'), longest: 3 },
  },
  night: {
    sky: [
      flat('night3', 'hill1'),
      flat('night3'),
      flat('night2', 'night3'),
      flat('night2'),
      flat('night1', 'night2'),
      flat('night0', 'night1'),
    ],
    sun: { ...flat('cream', 'dawn0'), high: 0.6, longest: 4 },
    glitter: { ...flat('cream', 'pond2', 'lake3'), longest: 3 },
    water: flat('pond1', 'pond2', 'pond1', 'pond0'),
  },
} satisfies Record<string, Light>
type Mood = keyof typeof moods
/** Every week has its own light, in turn. */
const turns: Mood[] = ['dawn', 'noon', 'dusk', 'night']
const water = {
  far: flat('lake2', 'lake3', 'lake2'),
  near: flat('lake1', 'lake0', 'lake1', 'lake2'),
}
const hills = { tones: ['hill0', 'hill1'] as Tone[], high: 0.9, studs: true }
const rock = { ...flat('hill1', 'hill2'), high: 0.7, longest: 3 }
const snow = { ...flat('snow1', 'snow1', 'snow0'), high: 0.75, longest: 3 }
const grass = {
  ...{ tones: ['leaf1', 'leaf2', 'leaf3'] as Tone[], high: 1.1 },
  ...{ studs: true, longest: 3 },
}

function ground(x: number, y: number, { sky, sun, ...lake }: Light): Patch {
  if (y < 4.4 - (x + 15) * 0.55 || y < 5 - (15 - x) * 0.55) return grass
  if (y < LAND) {
    const glitter = Math.abs(x - 4.5) < 1 + (LAND - y) * 0.16
    if (glitter && chance(Math.floor(x / 2), y) > 0.35) return lake.glitter
    if (lake.water) return lake.water
    return y > LAND - 2.6 + Math.sin(x) * 0.5 ? water.far : water.near
  }
  if (y < LAND + 1.3 + 0.9 * Math.sin(x * 0.42 + 1)) return hills
  const peak = 18.4 - Math.abs(x + 1.5) * 1.02
  if (y < peak)
    return y > 13.6 + 1.3 * Math.sin(x * 2.1) && y > peak - 4.2 ? snow : rock
  if (Math.hypot(x - 5, y - 15) < 2.7) return sun
  const band = ((y - LAND) / (22 - LAND)) * sky.length
  return sky[Math.min(sky.length - 1, Math.floor(band))]
}

/** A small cloud of blossom, thicker towards its middle. */
function cloud(on: Builder, [x, y]: Spot, stones: Stone[]) {
  for (let i = 0; i < 15; i++) {
    const out = 2.5 * Math.sqrt((i + 0.4) / 15)
    const a = i * 2.4 + chance(x, y)
    const near = 1 - out / 2.7
    const shade = ([3, 4, 3, 5, 4] as const)[i % 5]
    on.on([0, 0, 0], [], 1, stones[i % stones.length]).round(
      [x + Math.cos(a) * out, 0.4, -y - Math.sin(a) * out * 0.8],
      0.62,
      0.7 + near * 1.1,
      shade,
    )
  }
}

/** The blossom on the trees, some on the water and a few petals in the wind, so
 * that there is something from every task, all the way up. */
const clouds: Spot[] = [
  [-13, 9.6],
  [12.6, 10],
  [-8.8, 11.4],
  [9.2, 11.8],
  [-12, 14],
  [12.6, 14.4],
  [-9.4, 16.2],
  [9.8, 16.6],
]
const lilies: Spot[] = [
  [10.4, 3.9],
  [-10.3, 5],
  [8.9, 6.8],
  [-8.6, 7],
]
const petals: Spot[] = [
  [1.4, 17.3],
  [-5.8, 17.9],
  [7, 18.8],
  [-2, 19.6],
  [3.6, 20.4],
  [-7.6, 20.9],
]

/**
 * The picture for the week: a lake between two trees. All that flowers has the
 * stones of whoever did the task it is built with, which `who` knows by how far
 * up that is. `week` is the number of the week.
 */
export function lake(who: (share: number) => Stone[], week: number) {
  const on = facing()
  const mood = turns[week % turns.length]
  const [, up] = WIDE
  mosaic(on, WIDE, (x, y) => ground(x, y, moods[mood]))
  for (const side of [-1, 1]) {
    const wood = { tones: ['bark0', 'bark1'] as Tone[], base: 0.6 }
    limb(
      on,
      [
        [side * 13, 2.6],
        [side * 11.8, 7],
        [side * 10.4, 11],
        [side * 10.4, 15],
      ],
      { ...wood, wide: 1.1, high: 0.9 },
    )
    limb(
      on,
      [
        [side * 11.8, 7],
        [side * 13, 10],
      ],
      { ...wood, wide: 0.7 },
    )
  }
  for (const [x, y] of clouds) cloud(on, [x, y], who((y - 2.6) / up))
  for (const [x, y] of lilies)
    blossom(on, [x, y], 0.6, who((y - 0.9) / up), 0.4)
  petals.forEach(([x, y], i) => {
    const stones = who((y - 0.5) / up)
    const wind = on.on([x, 0.4, -y], [i * 1.3], 1, stones[i % stones.length])
    wind.block([0, 0, 0], [1.1, 0.4, 0.7], i % 2 ? 3 : 4, { studs: false })
  })
  return inOrder(on.bricks)
}

/** Seven lanterns on the lake, one for every day that is finished whole. */
export function lanterns() {
  const on = facing()
  for (let day = 0; day < 7; day++) {
    const x = (day - 3) * 2.7
    const y = 2.6 + (day % 2) * 1.7
    on.block([x, 0.4, -y], [2, 0.6, 0.5], 'ink', { studs: false })
    on.block([x, 0.4, -y - 0.9], [1.4, 1.1, 1.35], 'gold1', { studs: false })
    on.block([x, 0.4, -y - 1.75], [1.8, 1.2, 0.4], 'bark2', { studs: false })
  }
  return on.bricks
}
