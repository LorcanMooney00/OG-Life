/** Where in a drawing something is, in dots: from the left and the top, how wide and how
 * high. */
export type Patch = [left: number, top: number, wide: number, high: number]

/** Finds a spot on such a patch, by how far to the right and down it is, from 0 to 1. The
 * patch begins `edge` dots further in, for nothing beside it to show there. */
export const spotsOn =
  (
    [left, top, wide, high]: Patch,
    [allWide, allHigh]: [wide: number, high: number],
    edge = 3,
  ) =>
  (x: number, y: number): [number, number] => [
    (left + edge + x * (wide - 2 * edge)) / allWide,
    (top + edge + y * (high - 2 * edge)) / allHigh,
  ]
