import type { Name } from '../../../src/scene/whiteboard/lying'

/** A part of the picture, in pixels of the page, with this thing in its middle. */
export type Shot = {
  /** `end` is the upper right corner of the board. */
  of: Name | 'end'
  wide: number
  high: number
  /** How many dots there are for a pixel, and how much larger those are shown. */
  dots: number
  larger?: number
  /** How large the board is, as the reader has stepped back. */
  size?: number
  /** How far the ledge is under the middle of the screen, and the thing beside it. */
  down?: number
  aside?: number
  /** Moves the part that is shown. */
  up?: number
}

const close = { wide: 118, high: 40, dots: 12, up: 4 }
const real = { wide: 400, high: 36, dots: 2, larger: 4, up: 4 }
const far = { wide: 420, high: 26, dots: 2, larger: 4, up: 3, down: 80 }

export const sheets: Record<string, Shot[]> = {
  /** Their form. */
  form: [
    { of: 'green', ...close },
    { of: 'red', ...close },
    { of: 'eraser', ...close },
    { of: 'black', ...close },
    { of: 'blue', ...close, wide: 118 },
    { of: 'cap', ...close },
  ],
  /** Dot by dot, as it is on a sharp screen. */
  real: [
    { of: 'red', ...real, aside: -40 },
    { of: 'blue', ...real },
    { of: 'black', ...real },
    { of: 'red', ...real, down: 60, aside: -40 },
  ],
  far: [
    { of: 'red', ...far, size: 0.6 },
    { of: 'red', ...far, size: 0.35 },
    { of: 'red', ...far, size: 0.2 },
    { of: 'red', ...far, size: 0.2, aside: 0.6 },
  ],
  end: [{ of: 'end', wide: 100, high: 90, dots: 10 }],
  /** One of them as large as it can be. */
  eraser: [{ of: 'eraser', wide: 88, high: 34, dots: 26, up: 2 }],
  cap: [{ of: 'cap', wide: 60, high: 28, dots: 36, up: 1 }],
  red: [{ of: 'red', wide: 88, high: 26, dots: 26, up: -1 }],
}
