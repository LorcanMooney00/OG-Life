import { scaleOf } from './bookcase'
import type { Stand } from './boardPage'
import type { Pens } from './room/plan'
import type { Ink } from './whiteboard/ink'

type Size = [width: number, height: number]

/** The whiteboard as somebody left it. It hangs there like that for as long as its page isn't
 * open, for whoever sees it from the shelves. */
export type LastBoard = {
  /** How large it was, and the screen that this was on. */
  size: Size
  screen: Size
  /** How far over the rail on the wall it ended. */
  above: number
  pens: Pens
  /** What was written on it. */
  ink?: Ink
}

/** For somebody who has yet to go there on this device: about as large as it is with a usual
 * week on it, for a `k` of 1. That hardly differs from one screen to another. */
const USUAL = {
  size: [1550, 640],
  above: 132,
  pens: { blue: 480, green: 775, black: 1070 },
}

/** Where it is then, among furniture that is `k` times as large as in the code. Beside that it
 * is as large as it was, whichever screen it was on. Nobody stands in front of it, so it
 * doesn't matter where on the screen it would be. */
export function standOf(k: number, last?: LastBoard): Stand {
  const { above, pens, size } = last ?? USUAL
  const larger = last ? k / scaleOf(...last.screen).k : k
  const [width, height] = size.map((n) => n * larger)
  const lie = Object.entries(pens).map(([pen, at]) => [pen, at * larger])
  return {
    spot: { left: 0, top: 0, width, height },
    ...{ zoom: 1, scale: 1, middle: 0 },
    ...{ above, pens: Object.fromEntries(lie) },
  }
}
