import { facing, UPRIGHT } from './frame'
import { inOrder, limb, mosaic, type Patch, type Spot } from './mosaic'
import type { Tone } from './palette'
import type { Builder } from './pieces'
import { morning, winter } from './winter'

const part = (high: number, ...tones: Tone[]): Patch => ({
  ...{ tones, high, studs: true },
  longest: 3,
})

/** The robin, from its crown down to its belly. Every sign is one stud. */
const bird = [
  '....bbbbbbb.......',
  '..rrbbbbbbbbb.....',
  '..rrrrrbbbbbb.....',
  '..rrrrrbbbbbbb....',
  '..rrrrrrgbbbbb....',
  '.rrrrrrrrgbbbbb...',
  '.rrhhhhrdgbwwbbb..',
  'rrhhhhhhrdgwwwwbb.',
  'rhhhhhhhrdgwwwwwb.',
  'rhhhhhhhrdgwwwvvbb',
  'rrhhhhhrddgvvvbbbb',
  '.rrhhhrddgfbbbbbbb',
  '.prrrdddgpfbbbbbb.',
  '..ppgggppppfbbbb..',
  '..pppppppppff.....',
  '....ppppppf.......',
]
const FEET = 7
/** The breast stands out the most, and is darker where it turns away. */
const signs: Record<string, Patch> = {
  h: part(2.3, 3, 3, 2),
  r: part(1.8, 2, 2, 3),
  d: part(1.6, 1, 2),
  g: part(1.5, 'noon2'),
  p: part(1.6, 'cream', 'snow1'),
  f: part(1.4, 'dawn2', 'dawn1'),
  b: part(1.4, 'bark2', 'bark3', 'bark2', 'bark1'),
  // The top of its wing covers where the long feathers start.
  w: part(2.5, 'bark3', 'bark3', 'bark2'),
  v: part(2.5, 'wood1'),
}

function ground(x: number, y: number): Patch {
  const line = bird[bird.length - 1 - Math.floor(y - FEET)]
  const sign = signs[line?.[Math.floor(x + line.length / 2)]]
  return sign ?? morning(x, y)
}

/** The long feathers of its wing, which come together, and of its tail. */
function feathers(on: Builder) {
  for (let i = 0; i < 4; i++) {
    const from: Spot = [2.8 + i * 0.95, 13 + i * 0.5]
    const to: Spot = [7 + i * 0.62, 9 - i * 0.1]
    const tones: Tone[] = [i % 2 ? 'bark1' : 'bark0']
    limb(on, [from, to], { tones, wide: 0.98, base: 1.7 - i * 0.12 })
  }
  for (const [from, to, tone] of [
    [7.1, 8.4, 'bark0'],
    [7.7, 9.6, 'bark1'],
  ] as const) {
    const tail: Spot[] = [
      [from, 11],
      [to, 2.4],
    ]
    limb(on, tail, { tones: [tone], base: 0.8, wide: 1 })
  }
}

/** Two feet that hold on to the branch. */
function feet(on: Builder) {
  const tones: Tone[] = ['ink']
  for (const x of [-2.7, 1.1]) {
    const leg: Spot[] = [
      [x + 0.3, 8.2],
      [x, 6.6],
    ]
    limb(on, leg, { tones, wide: 0.5, high: 1.7 })
    for (const toe of [-0.8, 0, 0.8]) {
      const from: Spot = [x, 7]
      limb(on, [from, [x + toe, 6]], { tones, wide: 0.4, high: 1.9 })
    }
  }
}

/** Its beak, and its eye with the light in it. */
function face(on: Builder) {
  const tip: Spot = [-8.8, 19.8]
  for (const y of [20.4, 19.6])
    limb(on, [[-6.8, y], tip], { tones: ['ink'], wide: 0.6, base: 1 })
  on.round([-3, 1.8, -20.4], 1, 0.4, 'ink')
  on.round([-3.25, 2.2, -20.65], 0.38, 0.3, 'frost')
}

/** What the other one builds alone, in ruby: a robin on a branch in winter. */
export function robin() {
  const on = facing().on([0, 0, 0], [], 1, 'ruby')
  mosaic(on, UPRIGHT, ground)
  winter(on)
  feet(on)
  feathers(on)
  face(on)
  return inOrder(on.bricks)
}
