import type { Area, Column } from './areas'
import type { Box } from './rest'

const INKS: Record<Area, keyof Pens> = {
  ...{ soon: 'blue', today: 'blue', goals: 'green' },
  ...{ shopping: 'black', notes: 'black' },
}

/** How far from the left edge of the board each pen lies, if anything is written with
 * it. */
export type Pens = Partial<Record<'blue' | 'green' | 'black', number>>
export type Spot = Record<'left' | 'top' | 'width' | 'height', number>

/** The board, for whoever draws it under the writing. */
export type Drawn = {
  /** Where it would be on the screen if nobody had moved it, and how large it is. */
  spot: Spot
  /** How far down the middle of what one sees of it is. */
  middle: number
  /** What of it is written on, counted from its top left corner. */
  writing: Box
  pens: Pens
}
/** And where it is in this picture. Whoever has stepped back sees it smaller by
 * `scale`, around that middle, which `spot` knows nothing of. */
export type Place = Drawn & { scale: number }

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

/** How the board is laid out right now. */
export function drawnOf(view: HTMLElement, columns: Column[]): Drawn {
  const board = view.querySelector<HTMLElement>('.whiteboard')!
  const [x, y] = cornerOf(view, board)
  const written = columns.filter(({ rows }) => rows.length)
  const all = (edge: keyof Box) => written.map((column) => column[edge])
  return {
    spot: {
      ...{ left: view.offsetLeft + x, top: view.offsetTop + y },
      ...{ width: board.offsetWidth, height: board.offsetHeight },
    },
    middle: view.offsetTop + view.offsetHeight / 2,
    writing: {
      ...{
        left: Math.min(...all('left')) - x,
        top: Math.min(...all('top')) - y,
      },
      right: Math.max(...all('right')) - x,
      bottom: Math.max(...all('bottom')) - y,
    },
    pens: pensOf(columns, x),
  }
}
