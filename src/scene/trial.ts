import type { Room } from './bookcase'
import type { Standing, View } from './walk'

/**
 * TRIAL: from where a picture is taken, see kit-room: the middle of it on the wall, and
 * how large the board is there. It goes before any of this is live.
 */
export function trialView(board: Standing, bookcase: Room): View | undefined {
  type From = (board: object) => [x: number, y: number, size: number]
  const { stage } = globalThis as { stage?: From }
  if (!stage) return
  const { page, whole, room } = board
  const { end, cap, foot } = bookcase
  const [x, y, size] = stage({
    ...board,
    ...{ page: [page.x, page.y], whole: [whole.x, whole.y] },
    near: 1 / whole.far,
    shelf: { end, cap, foot, middle: room.y, small: 1 / room.far },
  })
  return { x, y, far: 1 / size }
}
