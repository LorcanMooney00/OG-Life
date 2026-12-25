import type { Point } from '../geometry'
import type { Stone } from './palette'
import { Builder } from './pieces'

const TURN = Math.PI * 2

/** The flower itself, on top of a stem. `side` is which way it hangs. */
const heads = {
  snowdrop(on: Builder, side = 1) {
    for (const [i, [x, y]] of [
      [0.25, 0.7],
      [0.9, 1.15],
      [1.6, 1.2],
      [2.2, 0.85],
    ].entries())
      on.round([side * x, y - 0.5, 0], 0.3, 0.75, i % 2 ? 'leaf3' : 'leaf2')
    const bell = on.on([side * 2.35, 0.15, 0], [0, 0, side * 0.12])
    bell.round([0, -0.45, 0], 0.62, 0.7, 'leaf3')
    bell.round([0, -2.3, 0], 0.4, 0.9, 3)
    for (let i = 0; i < 9; i++) {
      const [petal, row] = [Math.floor(i / 3), i % 3]
      const a = (petal / 3) * TURN + 0.5
      const out = 0.55 + row * 0.22
      bell.block(
        [Math.sin(a) * out, -1.35 - row * 0.8, Math.cos(a) * out],
        [[1.05, 1.2, 0.8][row], 0.82, 0.5],
        [4, 5, 4][row],
        { turn: [a], studs: false },
      )
    }
  },
  tulip(on: Builder) {
    on.round([0, -0.1, 0], 0.8, 0.5, 'leaf2')
    const rows = [
      [1, 1.4],
      [1.35, 1.75],
      [1.5, 1.85],
      [1.45, 1.55],
      [1.3, 0.92],
    ]
    rows.forEach(([out, wide], row) => {
      for (let i = 0; i < 6; i++) {
        if (row === 4 && i % 2) continue
        const a = (i / 6) * TURN + (i % 2) * 0.05
        const far = out + (i % 2 ? 0 : 0.22)
        on.block(
          [Math.sin(a) * far, 0.35 + row * 0.78, Math.cos(a) * far],
          [wide, 0.8, 0.72],
          1 + Number(row > 2) + Number(i % 2 === 0),
          { turn: [a], studs: false },
        )
      }
    })
    for (let i = 0; i < 3; i++)
      on.round(
        [Math.sin(i * 2.1) * 0.5, 3.1, Math.cos(i * 2.1) * 0.5],
        ...([0.25, 0.9, 'gold0'] as const),
      )
  },
  hyacinth(on: Builder) {
    const outs = [0.75, 1.05, 1.15, 1.15, 1.05, 0.9, 0.65, 0.1]
    const counts = [5, 6, 7, 7, 6, 5, 4, 1]
    outs.forEach((out, row) => {
      for (let i = 0; i < counts[row]; i++) {
        const a = (i / counts[row]) * TURN + row * 0.55
        on.block(
          [Math.sin(a) * out, row * 0.68 - 0.2, Math.cos(a) * out],
          [0.95, 0.66, 0.95],
          3 + ((row * 2 + i) % 3),
          { turn: [a, 0.25] },
        )
      }
    })
  },
}
export type Kind = keyof typeof heads
type Stem = {
  at: Point
  tall: number
  lean?: number
  /** Where its leaf starts, which side it is on, and how long it is. */
  leaf?: [height: number, side: number, length: number]
  side?: number
  stone: Stone
}

/** A stem with its leaf and its flower. */
export function stem(
  on: Builder,
  kind: Kind,
  { at, tall, lean = 0, leaf, side, stone }: Stem,
) {
  const foot = on.on(at, [0, 0, lean], 1, stone)
  for (let y = 0; y < tall; y++)
    foot.round([0, y, 0], 0.36, 1, y % 2 ? 'leaf2' : 'leaf1')
  if (leaf)
    for (let i = 0; i < leaf[2]; i++) {
      const last = i === leaf[2] - 1
      foot.block(
        [leaf[1] * (0.5 + i * 0.62), leaf[0] + i * 0.5, 0],
        [1.05, 0.42, last ? 0.8 : 1.15],
        (['leaf1', 'leaf2', 'leaf3'] as const)[i % 3],
        { turn: [0, 0, leaf[1] * 0.6], studs: last },
      )
    }
  heads[kind](foot.on([0, tall, 0]), side)
}

/**
 * The small one for a day. Done together, its petals are in both colours.
 */
export function small(on: Builder, at: Point, stones: Stone[]) {
  const foot = on.on(at)
  for (let y = 0; y < 2; y++) foot.round([0, y, 0], 0.26, 1, 'leaf2')
  for (const side of [-1, 1])
    foot.block([side * 0.5, 0.35, 0], [0.8, 0.3, 0.6], 'leaf3', {
      turn: [0, 0, side * 0.6],
      studs: false,
    })
  let laid = 0
  for (const [row, count] of [4, 5, 4, 1].entries())
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TURN + row * 0.6
      const out = [0.5, 0.62, 0.45, 0][row]
      foot
        .on([0, 2, 0], [], 1, stones[laid++ % stones.length])
        .block(
          [Math.sin(a) * out, row * 0.56 - 0.15, Math.cos(a) * out],
          [0.72, 0.55, 0.72],
          3 + ((row + i) % 3),
          { turn: [a, 0.2], studs: false },
        )
    }
}
