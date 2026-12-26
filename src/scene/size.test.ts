import { describe, expect, it } from 'vitest'
import { buildBookcase } from './bookcase'
import type { Point } from './geometry'
import { eyeAt, type Renderer } from './renderer'
import { hungIn, roomMoved, shelfMoved, SIZE } from './size'
import { viewFrom } from './view'

/** Where a point is on the screen, with everything moved like that. */
function seen(point: Point, moved: Point, eye: number) {
  const [x, y, z] = point.map((n, i) => n + moved[i])
  return [x, y].map((n) => (n * eye) / (eye - z))
}

describe.each([
  [393, 852],
  [844, 390],
  [1440, 900],
])('the bookcase in the room on %i by %i', (width, height) => {
  const eye = eyeAt(width, height)
  const renderer = { width, height, eye, solid() {} } as unknown as Renderer
  const room = buildBookcase(renderer)
  const { k, end, crown, foot, rear } = room
  const corners = [-end, 0, end].flatMap((x) =>
    [foot, 0, crown].flatMap((y) =>
      [rear, 0, 40 * k].map((z): Point => [x, y, z]),
    ),
  )

  it('looks the same as in its own units, from everywhere', () => {
    const ways = room.rows.flatMap((_, row) =>
      [-1, 0, 1].map((aside) => viewFrom(room, [aside, row])),
    )
    // Also from so far away that one sees all of it.
    for (const moved of [...ways, [-900, 300, -3 * eye] as Point])
      for (const corner of corners) {
        const there = corner.map((n) => n * SIZE) as Point
        const [x, y] = seen(corner, moved, eye)
        const now = seen(there, roomMoved(moved, eye), eye)
        expect(now[0]).toBeCloseTo(x, 6)
        expect(now[1]).toBeCloseTo(y, 6)
      }
  })

  it('is moved by as much again on the way back', () => {
    const moved: Point = [-120, 340, -700]
    shelfMoved(roomMoved(moved, eye), eye).forEach((n, i) =>
      expect(n).toBeCloseTo(moved[i], 6),
    )
  })

  it('is a little higher than the board, and not three times as high', () => {
    const hung = hungIn(room)
    // With some things on it, the board is about as high as this, or as a low screen.
    const board = Math.min(height, 780)
    expect((hung.crown - hung.foot) / board).toBeGreaterThan(1)
    expect((hung.crown - hung.foot) / board).toBeLessThan(1.7)
  })
})
