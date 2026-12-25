import { Builder } from './pieces'

/** How many studs a picture is across and up. */
export type Size = readonly [across: number, up: number]
export const UPRIGHT: Size = [22, 28]
export const WIDE: Size = [30, 22]
/** How wide the frame around it is. */
export const BORDER = 1.5
/** How far it leans back, in radians. */
const LEAN = 0.09
const DEEP = 2

/**
 * The face of a picture that stands on a shelf. On it, x goes across from the
 * middle, y comes towards the reader and z goes down from the lower edge.
 */
export const facing = () =>
  new Builder('emerald').on([0, BORDER, 0], [0, Math.PI / 2 - LEAN])

/** An empty board in a frame, for a picture to be built on. */
export function frame([across, up]: Size, studs = true) {
  const on = facing()
  on.block([0, -0.4, -up / 2], [across, 0.4, up], 'board', { studs })
  const [x, y] = [(across + BORDER) / 2, (up + BORDER) / 2]
  for (const side of [-1, 1]) {
    const smooth = { studs: false }
    on.block(
      [side * x, -0.4, -up / 2],
      [BORDER, DEEP, up + 2 * BORDER],
      'frame',
      smooth,
    )
    on.block(
      [0, -0.4, -up / 2 + side * y],
      [across, DEEP, BORDER],
      'frame',
      smooth,
    )
    // A thin gold line inside it, and a gold piece on every corner.
    const line = 0.24
    on.block(
      [side * (across - line) * 0.5, -0.4, -up / 2],
      [line, DEEP - 0.3, up],
      'gold0',
      smooth,
    )
    on.block(
      [0, -0.4, -up / 2 + side * (up - line) * 0.5],
      [across, DEEP - 0.3, line],
      'gold0',
      smooth,
    )
    for (const end of [-1, 1])
      on.block(
        [side * x, DEEP - 0.4, -up / 2 + end * y],
        [BORDER * 0.8, 0.2, BORDER * 0.8],
        'gold0',
      )
  }
  return on.bricks
}
