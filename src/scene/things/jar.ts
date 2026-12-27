import { BRICK } from '../kinds'
import { jarArt } from './jar/art'
import { glass, GLASS_JAR } from './jar/glass'
import { label } from './jar/label'
import { gathered, shade, shine } from './jar/light'
import { penSet } from './jar/pens'
import type { Part } from './shapes'
import type { Thing } from './thing'

/** How much of the row it takes up, like how thick a book is, and how high it is with its
 * pens. */
export const JAR = { wide: 70, high: 196 }

/** A glass jar with pens for the board, and a label tied to it that says what is on that. */
export function jar(): Part[] {
  return [
    { mesh: penSet(), kind: BRICK, art: jarArt, grainScale: 0.5 },
    { mesh: label(), kind: BRICK, art: jarArt, grainScale: 1.7 },
    shade(),
    shine(),
    gathered(),
    glass(),
  ]
}

/** It stands at the end of the row of books, on the side that the board is on, all year
 * round. */
export const markers: Record<string, Thing> = {
  markers: {
    ...{ make: jar, places: ({ jar }) => [jar], size: 1, lifts: true },
    // The light that falls through it goes further back than the jar is wide. As that is so
    // clear, only its thick floor darkens the shelf.
    ...{ room: [86, JAR.high, 0], foot: [GLASS_JAR.round - 3, 12, 28] },
  },
}
