import { waysOf, type Screen } from './eyes'
import type { Point } from './geometry'
import { folded } from './room/fold'
import type { Held, Standing } from './walk'

/** Three numbers for each of the two ways on the board, and for its upper left corner:
 * across the screen and down it, both as many times too large as the third, which is how
 * far ahead that is. */
type Seen = [across: number, down: number, far: number]

/**
 * Where the writing is seen for whoever has the room moved by `shift`, as a transform of it:
 * from the side, its near end is larger than its far one. The page has it `zoom` times as
 * large as it is laid out, and with its corner at `spot`, and the transform comes on top of
 * that. And how far that takes it from there at the most, in pixels.
 */
export function writingAt(
  screen: Screen,
  shift: Point,
  board: Pick<Standing, 'left' | 'top' | 'plane' | 'corner' | 'wall'>,
  { spot, zoom }: Pick<Held, 'spot' | 'zoom'>,
) {
  const { eye, width, height, lens, aside, low } = screen
  const { ahead, right } = waysOf(screen)
  const { left, top, plane } = board
  const [x, y, z] = folded(board, 'board', [left, top, plane])
  const [across, up, back] = [
    x + shift[0],
    y + shift[1],
    z + shift[2] - eye,
  ] as const
  /** On the screen, as the page would have it there without a transform. */
  const seen = (side: number, high: number, far: number): Seen => [
    ((width / 2 - aside - spot.left) * far + eye * lens * side) / zoom,
    ((height / 2 - low - spot.top) * far - eye * lens * high) / zoom,
    far,
  ]
  const from = seen(
    right[0] * across + right[2] * back,
    up,
    ahead[0] * across + ahead[2] * back,
  )
  // A step along the board goes away from the corner of the room, and one down goes down.
  const along = seen(right[2], 0, ahead[2])
  const down = seen(0, -1, 0)
  const corners = [0, width].flatMap((left) =>
    [0, height].map((top) => {
      const [a, b] = [(left - spot.left) / zoom, (top - spot.top) / zoom]
      const [p, q, far] = from.map((n, i) => n + a * along[i] + b * down[i])
      if (far <= 0) return Infinity
      return Math.hypot(p / far - a, q / far - b) * zoom
    }),
  )
  const column = ([p, q, far]: Seen) => [p / eye, q / eye, 0, far / eye]
  const matrix = [column(along), column(down), [0, 0, 1, 0], column(from)]
  return {
    off: Math.max(...corners),
    moves: `matrix3d(${matrix.flat().join(', ')})`,
  }
}
