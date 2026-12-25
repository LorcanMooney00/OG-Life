import { facing, UPRIGHT } from './frame'
import { inOrder, limb, mosaic, type Patch, type Spot } from './mosaic'
import type { Tone } from './palette'

const flat = (...tones: Tone[]): Patch => ({ tones, high: 0.4 })
const part = (high: number, ...tones: Tone[]): Patch => ({
  ...{ tones, high, studs: true },
  longest: 3,
})
const sky = [
  flat('night3', 'night2'),
  flat('night2', 'night3'),
  flat('night2', 'night1'),
  flat('night1', 'night0'),
]
const water = flat('pond1', 'pond2', 'pond1', 'pond0')
const moon = { ...flat('cream', 'cream', 'dawn0'), high: 0.6, longest: 4 }
const bank = part(0.7, 'leaf0', 'leaf1')
const pad = part(0.8, 'leaf2', 'leaf3')

/** The frog as it looks at you. Every sign is one stud. */
const frog = [
  '...bbb....bbb...',
  '..bwwwb..bwwwb..',
  '..bwkwb..bwkwb..',
  '..bwkwb..bwkwb..',
  '..bbbbbbbbbbbb..',
  '.bbbbbbbbbbbbbb.',
  '.bkbbbbbbbbbbkb.',
  '.bbkkkkkkkkkkbb.',
  '..bbbbbbbbbbbb..',
  '..dbbppppppbbd..',
  '.ddbppppppppbdd.',
  'dddbppppppppbddd',
  'dddbppppppppbddd',
  '.ddbbppppppbbdd.',
  'bbbb.bbbbbb.bbbb',
]
const FEET = 4
const signs: Record<string, Patch> = {
  b: part(1.5, 3, 4),
  d: part(1.2, 2, 3),
  p: part(1.7, 5),
  w: part(2, 'cream'),
  k: { ...part(2, 'ink'), studs: false },
}

function ground(x: number, y: number): Patch {
  const line = frog[frog.length - 1 - Math.floor(y - FEET)]
  const sign = signs[line?.[Math.floor(x + line.length / 2)]]
  if (sign) return sign
  if (Math.hypot(x / 10, (y - 4) / 2.6) < 1) return pad
  if (y < 13) return water
  if (y < 14.5 + Math.sin(x * 0.6)) return bank
  if (Math.hypot(x - 6, y - 24) < 3.2) return moon
  return sky[Math.min(sky.length - 1, Math.floor((y - 13) / 3.8))]
}

const stars: Spot[] = [
  [-5.4, 26],
  [-2.6, 23.4],
  [-6.2, 21.6],
  [0.6, 25.4],
  [0.2, 21.4],
  [9.8, 20.6],
  [-9.8, 27],
]

/** What someone builds alone, in their own colour. This one is a frog. */
export function pond() {
  const on = facing()
  mosaic(on, UPRIGHT, ground)
  for (const [x, y, lean] of [
    [-9.6, 21, 0.3],
    [-8.2, 24, -0.2],
    [9.6, 17.6, -0.4],
  ]) {
    const tones: Tone[] = ['leaf2', 'leaf3']
    const top = [x + lean, y] as const
    limb(on, [[x, 6], top], { tones, wide: 0.45, high: 0.5 })
    limb(on, [top, [x + lean * 1.2, y + 2.4]], { wide: 0.9, high: 0.9 })
  }
  stars.forEach(([x, y], i) =>
    on.round([x, 0.4, -y], i % 3 ? 0.26 : 0.36, 0.3, 'cream'),
  )
  return inOrder(on.bricks)
}
