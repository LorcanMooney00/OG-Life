import type { Point } from '../geometry'
import type { Frame } from '../stage'
import type { Program } from '../program'
import type { Hung } from '../size'
import type { Standing } from '../walk'

/** The colours that anything on the board is written in, so far as there is any. */
export type Pens = Partial<Record<'blue' | 'green' | 'black', number>>

/**
 * Where everything in the room is, in the scene's own units: across from the middle of
 * the books, up from there, and towards the reader. On the board a unit is a pixel of
 * the page. All of it is told as if both walls were one, which is folded at the corner.
 */
export type Plan = {
  /** How many times larger furniture is here than the sizes in the code. */
  k: number
  /** How large the bookcase is here, of what it is in front of the books. */
  size: number
  /** How far back the wall is that the bookcase hangs on. */
  wall: number
  /** How far across the other one meets it, with the board, see `fold`. */
  corner: number
  /** How high the floor is, and the rail on top of the panelling. */
  floor: number
  rail: number
  ceiling: number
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
  ...{ k: 1, size: 0.35, wall: -135, corner: 1000 },
  ...{ floor: -1342, rail: -782, ceiling: 738 },
  bookcase: { left: -670, right: 670, top: 310, foot: -650, front: 18 },
  board: { left: 1330, right: 3790, top: 90, foot: -650, front: -105 },
  pens: { blue: 1920, green: 2920, black: 3420 },
  isDark: false,
}

export function planOf(
  { k, size, end, crown, foot, front, rear }: Hung,
  { corner, left, top, width, height, floor, rail, ceiling, plane }: Standing,
  pens: Pens,
): Plan {
  return {
    ...{ k, size, wall: rear, corner, floor, rail, ceiling },
    bookcase: { left: -end, right: end, top: crown, foot, front },
    board: {
      ...{ left, right: left + width },
      ...{ top, foot: top - height, front: plane },
    },
    pens,
    isDark: document.documentElement.dataset.appearance === 'dark',
  }
}
