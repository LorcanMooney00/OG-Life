import type { Plan } from './plan'

/** How far everything goes on beyond the bookcase and beyond the board, for a `k` of 1.
 * From furthest away one sees 2000 of that on the widest of screens. */
const BEYOND = 3000
/** At least so many times half of the bookcase. In a low window `k` is small, but one sees
 * as far to the sides as in a high one, and the bookcase goes as far as there. */
const LOW = 1.6

/** Where the room ends to the left and to the right, out of everyone's sight. */
export function endsOf({
  k,
  bookcase,
  board,
}: Pick<Plan, 'k' | 'bookcase' | 'board'>) {
  const beyond = Math.max(BEYOND * k, LOW * bookcase.right)
  return [bookcase.left - beyond, board.right + beyond]
}
