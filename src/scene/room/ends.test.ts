import { expect, it } from 'vitest'
import { buildBookcase } from '../bookcase'
import { eyeAt, type Renderer } from '../renderer'
import { hungIn, roomMoved, sizeBeside } from '../size'
import { viewFrom } from '../view'
import { movedFor, standing, viewAt, walk } from '../walk'
import { endsOf } from './ends'
import { SOME_ROOM } from './plan'

it.each([
  [390, 844],
  [844, 390],
  [820, 1180],
  [1440, 900],
  [3440, 1440],
  // Low windows on a wide screen.
  [2560, 600],
  [3440, 600],
  [3440, 400],
])('nobody sees the end of the wall on %i by %i', (width, height) => {
  const eye = eyeAt(width, height)
  const renderer = { width, height, eye, solid() {} } as unknown as Renderer
  const room = buildBookcase(renderer)
  // As short as the board gets, so that one sees the most of the wall beyond it.
  const spot = { left: width * 0.1, top: 84, width: width * 0.8, height: 300 }
  const size = sizeBeside(room, spot.height)
  const hung = hungIn(room, size)
  const held = { spot, zoom: 1, above: 132 }
  const board = standing(hung, [width, height, eye], held)
  const { left, plane } = board
  const [from, to] = endsOf({
    k: room.k,
    bookcase: { ...SOME_ROOM.bookcase, left: -hung.end, right: hung.end },
    board: { ...SOME_ROOM.board, left, right: left + spot.width },
  })
  const first = viewAt(roomMoved(viewFrom(room, [0, 0]), eye, size), plane, eye)
  for (let turned = 0; turned <= 1; turned += 0.01) {
    const [x, , z] = movedFor(walk(board, first, turned), plane, eye)
    const half = ((width / 2) * (eye - z - hung.rear)) / eye
    expect(-x - half).toBeGreaterThan(from)
    expect(half - x).toBeLessThan(to)
  }
})
