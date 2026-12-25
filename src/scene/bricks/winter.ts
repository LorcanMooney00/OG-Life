import { limb, type Patch, type Spot } from './mosaic'
import type { Tone } from './palette'
import type { Builder } from './pieces'

const flat = (...tones: Tone[]): Patch => ({ tones, high: 0.4 })
const field = flat('frost')
const hill = flat('noon1')
const woods = flat('noon2')
const sun = {
  ...flat('dawn1', 'dusk0', 'dawn1'),
  ...{ high: 0.6, longest: 4 },
}
/** From the horizon up. */
const sky = [
  flat('dawn1'),
  flat('dawn1', 'dawn0'),
  flat('dawn0'),
  flat('noon0', 'dawn0'),
  flat('noon0'),
  flat('noon1', 'noon0'),
  flat('noon1'),
]
const HORIZON = 8
const bark: Tone[] = ['bark1', 'bark0']
const snow: Tone[] = ['frost']

/** From where it leaves the frame to its tip, getting thinner. */
const bough: [...Spot, wide: number][] = [
  [10.4, 7.8, 1.7],
  [5, 6.6, 1.45],
  [-0.6, 6.2, 1.2],
  [-5.6, 6, 0.7],
  [-9.8, 7.2, 0],
]
const twigs: Spot[][] = [
  [
    [-8, 6.8],
    [-9.8, 8.8],
    [-9.6, 10.6],
  ],
  [
    [-6, 6],
    [-7.4, 4.2],
  ],
]
const berries: Spot[] = [
  [-9.8, 11.4],
  [-9, 10.1],
  [-10, 9.8],
  [-7.6, 4],
  [-6.6, 3.2],
  [-8.6, 3.2],
]
const firs: [...Spot, size: number][] = [
  [-2.6, 1.8, 1],
  [0.4, 2.4, 0.8],
  [3.6, 1.6, 1.1],
]
const flakes: [...Spot, size: number][] = [
  [-9.4, 26, 0.3],
  [-5, 25.4, 0.42],
  [0.2, 26.6, 0.3],
  [9.8, 26.8, 0.38],
  [-9.8, 22.8, 0.32],
  [9.8, 18.4, 0.36],
  [-9.8, 16.4, 0.38],
]

/** A pale morning over fields in the snow. */
export function morning(x: number, y: number): Patch {
  if (y < 2.4 + Math.sin(x * 0.4 + 2)) return field
  if (y < 5.4 + Math.sin(x * 0.4 - 1)) return hill
  if (y < 9 + 1.3 * Math.sin(x * 0.9 + 1) + Math.sin(x * 2.3)) return woods
  if (Math.hypot(x - 7.5, y - 24.5) < 2.6) return sun
  const band = Math.floor((y - HORIZON) / 2.8)
  return sky[Math.max(0, Math.min(sky.length - 1, band))]
}

/** A branch with snow and berries on it, firs far away, and falling snow. */
export function winter(on: Builder) {
  bough.slice(1).forEach(([x, y], i) => {
    const [x0, y0, wide] = bough[i]
    const from: Spot = [x0 - 0.1, y0 + wide / 2]
    const to: Spot = [x + 0.1, y + wide / 2]
    limb(on, [[x0, y0] as const, [x, y]], { tones: bark, wide, high: 1.2 })
    limb(on, [from, to], { tones: snow, wide: 0.6, high: 1.5 })
  })
  for (const twig of twigs) limb(on, twig, { tones: bark, wide: 0.45 })
  for (const [x, y] of berries) on.round([x, 0.9, -y], 0.6, 0.6, 2)
  for (const [x, y, size] of firs)
    for (let i = 0; i < 4; i++)
      on.block(
        [x, 0.4, -y - (3.5 - i) * 0.8 * size],
        [(0.7 + i * 0.75) * size, 0.3, 0.8 * size],
        'noon3',
        { studs: false },
      )
  for (const [x, y, size] of flakes) on.round([x, 0.4, -y], size, 0.3, 'frost')
}
