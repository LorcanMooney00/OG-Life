import { describe, expect, test } from 'vitest'
import { STRIDE, type Mesh } from '../geometry'
import { endsOf } from './ends'
import { SOME_ROOM, type Plan } from './plan'
import { divided, FRAME, RAIL, SKIRTING, STILE, wainscot } from './wainscot'

/** The room as it is on some screens: how large it all is, half of the bookcase, and
 * where the board and the foot of both are. */
const ROOMS: Record<string, [number, number, number, number]> = {
  phone: [1.048, 326, 577.6, -662.6],
  'phone on its side': [0.4875, 406.8, 523.8, -336.3],
  laptop: [1, 670.2, 910.2, -647.1],
  'large screen': [1.125, 753.9, 1023.9, -722.9],
}
function planFor([k, end, left, foot]: [number, number, number, number]): Plan {
  const rail = foot - 132
  const floor = rail - 560 * k
  return {
    ...SOME_ROOM,
    ...{ k, floor, rail },
    bookcase: { ...SOME_ROOM.bookcase, left: -end, right: end, foot },
    board: { ...SOME_ROOM.board, left, right: left + 2000, foot },
  }
}

/** How far out from the wall it is at that place, or nothing if there is a hole. */
function outAt({ data, corners }: Mesh, x: number, y: number) {
  const at = (i: number) => data.slice(i * STRIDE, i * STRIDE + 3)
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i], corners[i + 1], corners[i + 2]].map(at)
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if (Math.abs(area) < 1e-9) continue
    const s = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area
    const t = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area
    if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue
    return a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2])
  }
}

describe.each(Object.entries(ROOMS))('the panelling on a %s', (_, room) => {
  const plan = planFor(room)
  const fields = divided(plan)
  const { k, bookcase, board, floor, rail, wall } = plan

  test('has an upright in the middle between the bookcase and the board', () => {
    expect(fields.first).toBeCloseTo((bookcase.right + board.left) / 2)
    // And one just as far on the other side of the bookcase.
    const across = (2 * fields.first) / fields.pitch
    expect(across).toBeCloseTo(Math.round(across))
  })

  test('has fields that lie down, and are not too long', () => {
    const wide = fields.pitch - STILE * k
    const ratio = wide / (fields.high - fields.low)
    expect(ratio).toBeGreaterThan(1.2)
    expect(ratio).toBeLessThan(1.9)
  })

  test('goes on far enough, and is not too much to draw', () => {
    const [left, right] = endsOf(plan).map(
      (x) => (x - fields.first) / fields.pitch,
    )
    const { corners } = wainscot(plan, fields, [left, right].map(Math.round))
    expect(corners.length / 3).toBeLessThan(25000)
  })

  test('has no holes from the rail down to the floor', () => {
    const mesh = wainscot(plan, fields, [-3, 3])
    const { first, pitch } = fields
    for (const part of [0.03, 0.09, 0.13, 0.3, 0.52, 0.97])
      for (let i = 0; i < 60; i++) {
        const y = floor + ((i + 0.5) / 60) * (rail - floor)
        const out = outAt(mesh, first + part * pitch, y)
        expect(out, `at ${part} of a field, ${y - floor} up`).toBeDefined()
        expect(out! - wall).toBeGreaterThan(0)
        expect(out! - wall).toBeLessThan(26 * k)
      }
  })
})

test('the mouldings go on where the next one ends', () => {
  // All three end on the boards that they are set in, which stand out as far everywhere.
  const face = FRAME[0][1]
  expect(RAIL[0][1]).toBe(face)
  expect(SKIRTING.at(-1)![1]).toBe(face)
  // None of them goes back under itself, or a part of it would be drawn twice.
  for (const outline of [RAIL, SKIRTING, FRAME])
    for (let i = 1; i < outline.length; i++)
      expect(outline[i][0]).toBeGreaterThanOrEqual(outline[i - 1][0])
})
