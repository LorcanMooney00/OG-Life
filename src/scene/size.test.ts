import { describe, expect, it } from 'vitest'
import { buildBookcase } from './bookcase'
import type { Point } from './geometry'
import { eyeAt } from './eyes'
import type { Renderer } from './renderer'
import { HIGHER, hungIn, roomMoved, shelfMoved, sizeBeside } from './size'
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
    for (const size of [0.35, 0.8])
      for (const moved of [...ways, [-900, 300, -3 * eye] as Point])
        for (const corner of corners) {
          const there = corner.map((n) => n * size) as Point
          const [x, y] = seen(corner, moved, eye)
          const now = seen(there, roomMoved(moved, eye, size), eye)
          expect(now[0]).toBeCloseTo(x, 6)
          expect(now[1]).toBeCloseTo(y, 6)
        }
  })

  it('is moved by as much again on the way back', () => {
    const moved: Point = [-120, 340, -700]
    const there = roomMoved(moved, eye, 0.6)
    shelfMoved(there, eye, 0.6).forEach((n, i) =>
      expect(n).toBeCloseTo(moved[i], 6),
    )
  })

  it('is as much higher than the board, however tall that gets', () => {
    // From a quiet week to more goals than anyone has, or up to a whole window.
    for (const board of [0.8, 1, 1.5].map((n) => n * Math.min(height, 1000))) {
      const hung = hungIn(room, sizeBeside(room, board))
      expect((hung.crown - hung.foot) / board).toBeCloseTo(HIGHER)
    }
  })

  it('is never larger there than in front of the books', () => {
    expect(sizeBeside(room, 20 * height)).toBe(1)
  })
})
