import type { Plan } from './plan'

/** How far everything goes on beyond the bookcase and beyond the board, for a `k` of 1.
 * From furthest away one sees 2000 of that on the widest of screens. */
const BEYOND = 3000

/** Where the room ends to the left and to the right, out of everyone's sight. */
export const endsOf = ({
  k,
  bookcase,
  board,
}: Pick<Plan, 'k' | 'bookcase' | 'board'>) => [
  bookcase.left - BEYOND * k,
  board.right + BEYOND * k,
]
