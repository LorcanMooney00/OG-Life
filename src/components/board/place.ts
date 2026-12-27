import type { Overall } from '../../lib/hands/overall'
import type { Area, Column } from './areas'

const INKS: Record<Area, keyof Pens> = {
  ...{ soon: 'blue', today: 'blue', goals: 'green', shopping: 'black' },
}

/** How far from the left edge of the board each pen lies, if anything is written with
 * it. */
export type Pens = Partial<Record<'blue' | 'green' | 'black', number>>
export type Spot = Record<'left' | 'top' | 'width' | 'height', number>

/** The board as it is laid out, for whoever draws it under the writing. */
export type Drawn = {
  /** Where it would be on the screen if nobody had moved it, and how large it is. */
  spot: Spot
  /** How far in it begins on the wall right around it, across and down. */
  within: [number, number]
  /** How far down the middle of what one sees of it is. */
  middle: number
  pens: Pens
}
/** And where it is in this picture: that corner of it, which the reader sees `zoom` times
 * as large as it is laid out. Whoever has stepped back from that for a moment sees it
 * smaller by `scale`, around that middle, which `spot` knows nothing of. */
export type Place = Omit<Drawn, 'within'> & {
  zoom: number
  scale: number
  /** Whether the reader has gone back from its wall to see more of the room. */
  overall?: Overall
}

/** Where something is in the room, however far the board is moved. */
export function cornerOf(view: HTMLElement, el: HTMLElement): [number, number] {
  const parent = el.offsetParent as HTMLElement | null
  const [left, top] =
    parent && parent !== view ? cornerOf(view, parent) : [0, 0]
  return [left + el.offsetLeft, top + el.offsetTop]
}

/** There is one pen of each colour, under the middle of what is written with it, as
 * near to Goals as there is any. */
export function pensOf(columns: Column[], edge: number): Pens {
  const home = columns.findIndex(({ area }) => area === 'goals')
  const away = (column: Column) => Math.abs(columns.indexOf(column) - home)
  const pens: Pens = {}
  const nearest = [...columns].sort((a, b) => away(a) - away(b))
  for (const { area, nth, left, right } of nearest)
    if (!nth) pens[INKS[area]] ??= (left + right) / 2 - edge
  return pens
}

/** How far over the rail on the wall the board ends. */
export const railUnder = (el: HTMLElement) =>
  parseFloat(getComputedStyle(el).getPropertyValue('--rail'))

/** How the board is laid out right now. */
export function drawnOf(view: HTMLElement, columns: Column[]): Drawn {
  const board = view.querySelector<HTMLElement>('.whiteboard')!
  const [x, y] = cornerOf(view, board)
  return {
    spot: {
      ...{ left: view.offsetLeft + x, top: view.offsetTop + y },
      ...{ width: board.offsetWidth, height: board.offsetHeight },
    },
    within: [board.offsetLeft, board.offsetTop],
    middle: view.offsetTop + view.offsetHeight / 2,
    pens: pensOf(columns, x),
  }
}
