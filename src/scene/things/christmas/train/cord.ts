import { place, type Point } from '../../../geometry'
import { add, curve, tube } from '../../shapes'
import type { Stuff } from './stuff'
import { turned } from './wood'

/** From the ring in front of the engine down to the shelf, and back along the wheels. */
const line = curve(
  [
    [106, 12, 0],
    [110, 5, 4],
    [109, 1, 14],
    [98, 1, 30],
    [76, 1, 37],
    [54, 1, 33],
    [34, 1, 37],
    [21, 1, 46],
    [12, 4, 51],
  ],
  5,
)
const END: Point = [8, 5, 53]

/** What a child pulled it along by: a cord with a wooden bead at its end. */
export function cord({ red, brass, tones }: Stuff) {
  add(tones, (m) => tube(m, line, 0.95, 5), { tone: 'twine' })
  const ball: [number, number][] = Array.from({ length: 9 }, (_, i) => {
    const a = (0.08 + (0.84 * i) / 8) * Math.PI
    return [5 * Math.sin(a), -5 * Math.cos(a)]
  })
  turned(red, ball, { to: place(END, 1, 20, 0, 82), grain: 1, steps: 16 })
  const eye = Array.from({ length: 11 }, (_, i): Point => {
    const a = (i / 10) * Math.PI * 2
    return [104 + 2.6 - 2.6 * Math.cos(a), 13.5 + 2.6 * Math.sin(a), 0]
  })
  tube(brass, eye, 0.8, 5)
}
