import type { Stone } from './palette'
import { Builder } from './pieces'

const TURN = Math.PI * 2

/** The vase of a month, in the colour of that month's stone. */
export function vase(on: Builder) {
  const outs = [2.3, 3, 3.45, 3.55, 3.3, 2.75, 2.2, 2.05, 2.6]
  outs.forEach((out, row) => {
    const count = 14
    const wide = ((TURN * out) / count) * 1.04
    for (let i = 0; i < count; i++) {
      const a = ((i + (row % 2) / 2) / count) * TURN
      on.block(
        [Math.sin(a) * out, row * 0.95, Math.cos(a) * out],
        [wide, 0.95, 0.9],
        (['garnet0', 'garnet2', 'garnet3', 'garnet1'] as const)[
          (i * 3 + row) % 4
        ],
        { turn: [a], studs: row === outs.length - 1 },
      )
    }
  })
  // So that nobody sees through the gaps.
  on.round([0, 0.3, 0], 1.8, 7.2, 'ink')
}

/** The patch where this week's flowers grow. */
export function bed(on: Builder) {
  for (let i = 0; i < 16; i++)
    on.block(
      [((i % 8) - 3.5) * 2.4, 0, i < 8 ? -2 : 2],
      [2.4, 0.45, 4],
      (i + Number(i < 8)) % 2 ? 'leaf0' : 'leaf1',
    )
}

/** Bricks that were earned and are still to be used, one on the other. */
export function tower(on: Builder, count: number) {
  for (let i = 0; i < count; i++)
    on.block([0, i * 1.05, 0], [2.5, 1.05, 1.7], [3, 1, 4][i % 3], {
      turn: [Math.sin(i * 7) * 0.12],
    })
}

export function frog(on: Builder) {
  const flat = { studs: false }
  /** A row of two or more, a shade apart. */
  const row = (
    y: number,
    z: number,
    [w, h, d]: [number, number, number],
    tone: number,
    look?: typeof flat,
  ) => {
    const count = Math.round(w / 1.6)
    for (let i = 0; i < count; i++)
      on.block(
        [((i - (count - 1) / 2) * w) / count, y, z],
        [w / count, h, d],
        tone - (i % 2),
        look,
      )
  }
  for (const side of [-1, 1]) {
    on.block([side * 1.9, 0, 2], [1.8, 0.6, 1.8], 2)
    on.block([side * 2.3, 0.1, -0.4], [1.5, 1.9, 2.6], 2)
  }
  row(0.3, 0, [3.2, 1, 3], 3)
  row(1.3, 0, [3.4, 0.9, 3], 3)
  row(0.45, 1.65, [2.4, 1.6, 0.4], 5, flat)
  row(2.2, 0.3, [4.4, 0.8, 3.3], 3, flat)
  row(3, 0.2, [4.2, 0.9, 3.1], 4)
  on.block([0, 2.9, 1.95], [3.2, 0.2, 0.2], 'ink', flat)
  for (const side of [-1, 1]) {
    on.block([side * 1.25, 3.85, 0.8], [1.4, 1.3, 1.3], 3, flat)
    on.block([side * 1.25, 4.05, 1.5], [0.95, 0.9, 0.2], 'cream', flat)
    on.block([side * 1.15, 4.2, 1.62], [0.5, 0.6, 0.16], 'ink', flat)
  }
}

/** Everything one of these lays. */
export function made(stone: Stone, make: (on: Builder) => void) {
  const on = new Builder(stone)
  make(on)
  return on.bricks
}
