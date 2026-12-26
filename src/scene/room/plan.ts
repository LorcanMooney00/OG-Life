import type { Room } from '../bookcase'
import type { Point } from '../geometry'
import type { Frame, Program } from '../renderer'
import type { Standing } from '../walk'

/** The colours that anything on the board is written in, so far as there is any. */
export type Pens = Partial<Record<'blue' | 'green' | 'black', number>>

/**
 * Where everything in the room is, in the scene's own units: across from the middle of
 * the books, up from there, and towards the reader. On the board a unit is a pixel of
 * the page.
 */
export type Plan = {
  /** How many times larger furniture is here than the sizes in the code. */
  k: number
  /** How far back the wall is that both hang on. */
  wall: number
  /** How high the floor is, and the rail on top of the panelling. */
  floor: number
  rail: number
  /** The bookcase, which keeps the light off the wall and the floor. */
  bookcase: Block
  /** The edge of the board all around. `front` is its enamel, which the page is on. */
  board: Block
  /** Where on the ledge under it each pen lies, across. */
  pens: Pens
  isDark: boolean
}
/** From the wall to its `front`. */
export type Block = {
  left: number
  right: number
  top: number
  foot: number
  front: number
}

/**
 * Something that is drawn with shaders of its own, in the same picture as the bookcase
 * and before that. It leaves writing to the depth buffer on, and blending off.
 */
export type Painter = {
  programs: Program[]
  /** Everything has its place now, or another one, as when a list on the board grows. */
  arrange: (plan: Plan) => void
  /** `shift` is how far all of the room is moved for where the reader stands. */
  draw: (frame: Frame, shift: Point) => void
}

/** A room like any other, to try all of its shaders on before anyone looks. */
export const SOME_ROOM: Plan = {
  ...{ k: 1, wall: -320, floor: -2140, rail: -1580 },
  bookcase: { left: -1000, right: 1000, top: 600, foot: -1440, front: 40 },
  board: { left: 1240, right: 3700, top: -700, foot: -1440, front: -290 },
  pens: { blue: 1500, green: 2500, black: 3000 },
  isDark: false,
}

/** What sticks out to the front of the bookcase, over its feet and under its top. */
const FRONT = 40

export function planOf(
  { k, end, crown, foot }: Room,
  { left, top, width, height, floor, rail, plane }: Standing,
  rear: number,
  pens: Pens,
): Plan {
  return {
    ...{ k, wall: rear, floor, rail },
    bookcase: { left: -end, right: end, top: crown, foot, front: FRONT * k },
    board: {
      ...{ left, right: left + width },
      ...{ top, foot: top - height, front: plane },
    },
    pens,
    isDark: document.documentElement.dataset.appearance === 'dark',
  }
}
