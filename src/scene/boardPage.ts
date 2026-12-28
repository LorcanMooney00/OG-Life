import type { Pens } from './room/plan'
import type { Held } from './walk'
import type { Ink } from './whiteboard/ink'

/** How the reader has the board on the screen, in front of it. Where it is and how large is
 * without the step back. */
export type Stand = Held & {
  /** How much smaller all of it is for a reader who has stepped back a little, and how
   * far down the middle is that it gets smaller towards. A keyboard moves that up. */
  scale: number
  middle: number
  /** How far from its left edge each pen lies. */
  pens: Pens
}

/** The page with the whiteboard, as far as the scene has to do with it. */
export type BoardPage = {
  /** What all of it is in, and the canvas under it. */
  stage: HTMLElement
  /** What is written on the board, which is moved as a whole. */
  writing: HTMLElement
  /** Waits until one can see the pictures that there are of it until it is drawn. */
  shown: () => Promise<void>
  /** Where the board is right now, for as long as it is there. */
  stand: () => Stand | undefined
  /** Has it stand still, as large as ever. */
  halt: () => void
  /** All that is written on it, for a picture of that. */
  read: () => Ink
  /** Tells of each picture in which the reader has moved it, until that is called. */
  follow: (moved: () => void) => () => void
}
