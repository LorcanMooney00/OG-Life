/** How far away the other side of the room is, which one sees in the board, for a `k` of 1.
 * As that is so far, it goes past at another pace than the board does. */
export const ACROSS = 3300

/** How much of it there is in the picture that the page has for as long as the scene isn't
 * there: so far to each side of the middle of the board, and up and down from the upper edge
 * of its frame. */
export const REACH = 2400

/** How large something there looks in a board that one is so `far` away from, next to the
 * board itself: smaller, as it is that much further away. */
export const seenThere = (k: number, far: number) => far / (far + ACROSS * k)
