import { Builder } from './pieces'

/** How many studs a picture is across and up. */
export type Size = readonly [across: number, up: number]
export const UPRIGHT: Size = [22, 28]
export const WIDE: Size = [30, 22]
/** How wide the frame around it is. */
export const BORDER = 1.5
/** How far it leans back, in radians. */
export const LEAN = 0.09
const DEEP = 2
/** How thick the plate is that all of it is built on. */
const PLATE = 0.4
/** The gold line inside the frame: how wide it is, and how far out from the plate. */
export const LINE = { wide: 0.24, out: DEEP - 0.3 - PLATE }

/**
 * The face of a picture that stands on a shelf. On it, x goes across from the
 * middle, y comes towards the reader and z goes down from the lower edge.
 */
export const facing = () =>
  new Builder('emerald').on([0, BORDER, 0], [0, Math.PI / 2 - LEAN])

/** An empty board in a frame, for a picture to be built on. */
export function frame([across, up]: Size) {
  const on = facing()
  on.block([0, -PLATE, -up / 2], [across, PLATE, up], 'board', {
    bare: true,
  })
  const [x, y] = [(across + BORDER) / 2, (up + BORDER) / 2]
  for (const side of [-1, 1]) {
    const smooth = { studs: false }
    on.block(
      [side * x, -PLATE, -up / 2],
      [BORDER, DEEP, up + 2 * BORDER],
      'frame',
      smooth,
    )
    on.block(
      [0, -PLATE, -up / 2 + side * y],
      [across, DEEP, BORDER],
      'frame',
      smooth,
    )
    // A thin gold line inside it, and a gold piece on every corner.
    const { wide, out } = LINE
    on.block(
      [side * (across - wide) * 0.5, -PLATE, -up / 2],
      [wide, out + PLATE, up],
      'gold0',
      smooth,
    )
    on.block(
      [0, -PLATE, -up / 2 + side * (up - wide) * 0.5],
      [across, out + PLATE, wide],
      'gold0',
      smooth,
    )
    for (const end of [-1, 1])
      on.block(
        [side * x, DEEP - PLATE, -up / 2 + end * y],
        [BORDER * 0.8, 0.2, BORDER * 0.8],
        'gold0',
      )
  }
  return on.bricks
}
