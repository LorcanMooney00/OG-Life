/** From how far to the right of the corner the board ends on, for a `k` of 1, the lamp is
 * further off, and points and reaches further. In a low window that end would be in the
 * dark. */
const LONG = 2250

/** How large its pool of light is, as `k` is for the rest of the room, with a board that ends
 * so far from the corner. The page asks for it too, for its pictures of the room. */
export const poolFor = (end: number, k: number) => Math.max(k, end / LONG)
