import type { Stone } from '../../lib/bricks/stones'
import { facing, UPRIGHT } from './frame'
import { blossom, chance, inOrder, limb, mosaic, type Patch } from './mosaic'
import type { Spot } from './mosaic'

const sky: Patch[] = [
  { tones: ['dawn3', 'dawn2'], high: 0.4 },
  { tones: ['dawn2', 'dawn1'], high: 0.4 },
  { tones: ['dawn1', 'dawn1', 'dawn0'], high: 0.4 },
  { tones: ['dawn0', 'dawn0', 'dawn1'], high: 0.4 },
]
const flowers: [...Spot, size: number][] = [
  [-8.2, 3.6, 1],
  [-3.2, 6.2, 1.15],
  [4.4, 7.2, 1.2],
  [8.6, 10.6, 1],
  [-6.6, 11.2, 1.2],
  [0.4, 12.4, 1.3],
  [6.2, 15.4, 1.15],
  [-4.6, 17.6, 1.25],
  [2.2, 19.2, 1.1],
  [8.4, 20.6, 1.05],
  [-8, 22.6, 1.05],
  [5.4, 24.6, 1.25],
  [-2.2, 24, 1],
]

/**
 * Today's picture: a branch in blossom. Every task is a few of its flowers, in
 * the colour of whoever did it. `who` has them in the order they were ticked.
 */
export function branch(who: Stone[][]) {
  const on = facing()
  const [, up] = UPRIGHT
  mosaic(on, UPRIGHT, (x, y) => {
    const band = (y / up) * sky.length + 0.5 * Math.sin(x * 0.35 + y * 0.2)
    return sky[Math.max(0, Math.min(sky.length - 1, Math.floor(band)))]
  })
  const tones = ['bark0', 'bark1', 'bark2'] as const
  const wood = { tones: [...tones] }
  limb(
    on,
    [
      [-10.6, 2.4],
      [-6, 7],
      [-1.6, 10.4],
      [1.8, 15],
    ],
    { ...wood, wide: 1.25, high: 0.8 },
  )
  limb(
    on,
    [
      [1.8, 15],
      [3.6, 20],
      [5.6, 24.4],
    ],
    { ...wood, wide: 0.9 },
  )
  for (const [from, bend, to] of [
    [
      [-6, 7],
      [-0.6, 6.4],
      [4.4, 7.2],
    ],
    [
      [4.4, 7.2],
      [6.8, 8.4],
      [8.6, 10.6],
    ],
    [
      [-1.6, 10.4],
      [-4, 14],
      [-4.6, 17.6],
    ],
    [
      [-4.6, 17.6],
      [-6.8, 20],
      [-8, 22.6],
    ],
    [
      [1.8, 15],
      [4.4, 15.8],
      [6.2, 15.4],
    ],
    [
      [3.6, 20],
      [6.2, 20],
      [8.4, 20.6],
    ],
    [
      [-4.6, 17.6],
      [-3, 21],
      [-2.2, 24],
    ],
  ] as Spot[][])
    limb(on, [from, bend, to], { ...wood, wide: 0.6 })
  flowers.forEach(([x, y, size], i) => {
    const stones = who[Math.floor((i / flowers.length) * who.length)]
    blossom(on, [x, y], size, stones)
    // A bud beside every other one, and a leaf beside the rest.
    const side = chance(x, y) > 0.5 ? 1 : -1
    if (i % 2)
      on.on(
        [Math.min(9.8, x + side * 2.3), 0.4, -y - 1.5],
        [],
        1,
        stones[0],
      ).round([0, 0, 0], 0.45, 0.6, 2)
    else
      on.block([x + side * 2, 0.4, -y + 1.2], [1.5, 0.4, 0.7], 'leaf3', {
        turn: [side * 0.7],
        studs: false,
      })
  })
  return inOrder(on.bricks)
}
