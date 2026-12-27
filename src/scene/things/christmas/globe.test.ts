import { expect, it } from 'vitest'
import { aroundOf } from '../../around'
import { scaleOf } from '../../bookcase'
import { STRAIGHT_AHEAD } from '../../eyes'
import { place, type Point } from '../../geometry'
import { partOf } from '../../snow/pane'
import { christmas } from '../christmas'
import { MIDDLE } from './globe'

const screens = [
  [320, 568],
  [390, 844],
  [430, 932],
  [844, 390],
  [768, 1024],
  [1280, 800],
  [2560, 1080],
]
/** In the ball, no snow falls any lower than this, or any nearer to the reader. */
const [LOW, NEAR] = [-61, 78]

// The snow falls on a pane before the resting shelf, which knows nothing of what
// may be in front of the globe there.
it.each(screens)('has nothing before it at %i x %i', (width, height) => {
  const eye = 2.3 * Math.max(height, width * 0.62)
  const { k } = scaleOf(width, height)
  const room = {
    // Where the bookcase ends on the right, far from the globe.
    ...{ k, top: 340 * k, end: 2 * width, crown: 700 * k, rear: -300 * k },
    jar: { at: [120 * k, 0, -42 * k] as Point },
    ...aroundOf([width, height, eye], { k, deck: 0 }),
  }
  const { globe, ...others } = christmas
  const [{ at }] = globe.places(room)
  for (let down = 0; down <= 2; down += 0.25) {
    const look = room.rows[Math.round(down)].look
    const seen = ([x, y, z]: Point): Point => [
      x - room.across,
      y + look,
      z - room.back,
    ]
    const size = globe.size * k
    const middle = at.map((n, axis) => n + MIDDLE[axis] * size) as Point
    const ball = { model: place(seen(middle), size) }
    const part = partOf(ball, { ...STRAIGHT_AHEAD, width, height, eye }, 1)
    if (!part) continue
    const [, up, back] = seen(middle)
    const ground =
      height / 2 - ((up + LOW * size) * eye) / (eye - back - NEAR * size)
    for (const { places, size, room: takes } of Object.values(others))
      for (const { at: spot, larger = 1 } of places(room)) {
        if (spot[2] <= at[2]) continue
        const [x, y, z] = seen(spot)
        const near = eye / (eye - z)
        const [wide, , hangs] = takes.map((n) => n * size * larger * k)
        const left = width / 2 + (x - wide) * near
        const right = width / 2 + (x + wide) * near
        if (right < part.left || left > part.left + part.width) continue
        // It hangs over the globe, or stands on the shelf below.
        const low = height / 2 - (y - hangs) * near
        const high = height / 2 - (y + takes[1] * size * larger * k) * near
        const isClear = low < part.top || high > ground
        expect(isClear).toBe(true)
      }
  }
})
