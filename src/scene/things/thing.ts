import type { Around } from '../around'
import type { Point } from '../geometry'
import type { Part } from './shapes'

export type Room = {
  k: number
  top: number
  end: number
  crown: number
  rear: number
  vase?: Point
  /** Where the jar of pens is, in the row of books. */
  jar: Place
} & Pick<Around, 'side' | 'out' | 'rows' | 'album'>
/** One spot where a thing is, how it is turned, how much larger it is there, and
 * whether it is the other way round, as in a mirror. */
export type Place = {
  at: Point
  turn?: number
  larger?: number
  mirrored?: boolean
}
export type Make = () => Part[]
/** What people put on their shelves. */
export type Thing = {
  make?: Make
  /** Fetches what makes it, by its name, as only a wide screen has room for it. */
  fetch?: () => Promise<Record<string, Make>>
  places: (room: Room) => Place[]
  size: number
  /** Half its width, its height, and how far it hangs down. */
  room: [wide: number, high: number, hangs: number]
  /** On the crown or at an end of the bookcase, so none of it is in sight from the books. */
  isAround?: boolean
  /** Comes up a little under a finger, as it opens something. */
  lifts?: boolean
  /** Those with the same name here are one thing that takes long to make. */
  set?: string
  /** What of it stands on the shelf, for the shade around its foot. */
  foot?: [wide: number, high: number, deep: number]
}

/**
 * Left (-1) or right (1) of the middle, and on which shelf: 1 is right below the
 * books. Then how far from the middle of that spot and from the front it is.
 */
export const on =
  (way: -1 | 1, row: number, [x, z]: [x: number, z: number], turn?: number) =>
  ({ k, side, rows }: Room): Place[] => [
    { at: [way * side + x * k, rows[row].y, z * k], turn },
  ]

/** The same beyond the picture on that side, where only a wide screen has room: `x` is how
 * much further out it is. The books are on shelf 0. */
export const beyond =
  (way: -1 | 1, row: number, [x, z]: [x: number, z: number], turn?: number) =>
  ({ k, out, rows }: Room): Place[] =>
    out ? [{ at: [way * (out + x * k), rows[row].y, z * k], turn }] : []
