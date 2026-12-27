import { waysOf, type Screen } from './eyes'
import type { Point } from './geometry'
import type { Spot } from './walk'

/** Three numbers for each of the two ways on the board, and for its upper left corner:
 * across the screen and down it, both as many times too large as the third, which is how
 * far ahead that is. */
type Seen = [across: number, down: number, far: number]

/** Everything there is flat, so nobody sees how deep that makes it. But with another depth than
 * usual Chrome reckons only as far as the wall for what is drawn on it. Otherwise it goes to
 * the screen and back, and the last trace of perspective that is left of that has it draw
 * each stroke as thin as if it had no scale, also once the reader is there. */
const DEEP = 2

/**
 * Where something of the page is seen that is flat on one of the walls, as a transform of it:
 * from the side, its near end is larger than its far one. Its upper left corner is `from`
 * there in the scene, as that is moved right now, and it goes `along` the wall. The page has
 * it `zoom` times as large as it is laid out, and with its corner at `spot`, and the transform
 * comes on top of that. And how far that takes it from there at the most, in pixels.
 */
export function onWall(
  screen: Screen,
  [x, y, z]: Point,
  along: Point,
  { spot, zoom }: { spot: Pick<Spot, 'left' | 'top'>; zoom: number },
) {
  const { eye, width, height, lens, aside, low } = screen
  const { ahead, right } = waysOf(screen)
  /** On the screen, as the page would have it there without a transform. */
  const seen = (side: number, high: number, far: number): Seen => [
    ((width / 2 - aside - spot.left) * far + eye * lens * side) / zoom,
    ((height / 2 - low - spot.top) * far - eye * lens * high) / zoom,
    far,
  ]
  const level = (way: Readonly<Point>, [across, , back]: Point) =>
    way[0] * across + way[2] * back
  const there: Point = [x, y, z - eye]
  const from = seen(level(right, there), y, level(ahead, there))
  const on = seen(level(right, along), 0, level(ahead, along))
  const down = seen(0, -1, 0)
  const corners = [0, width].flatMap((left) =>
    [0, height].map((top) => {
      const [a, b] = [(left - spot.left) / zoom, (top - spot.top) / zoom]
      const [p, q, far] = from.map((n, i) => n + a * on[i] + b * down[i])
      if (far <= 0) return Infinity
      return Math.hypot(p / far - a, q / far - b) * zoom
    }),
  )
  const column = ([p, q, far]: Seen) => [p / eye, q / eye, 0, far / eye]
  const matrix = [column(on), column(down), [0, 0, DEEP, 0], column(from)]
  return {
    off: Math.max(...corners),
    moves: `matrix3d(${matrix.flat().join(', ')})`,
  }
}
