/** The colours of the pens in pens.css, by day and in the evening. */
export const PENS = {
  black: ['#24282b', '#f1f3ee'],
  worn: ['#555c61', '#b7beba'],
  blue: ['#17429a', '#93c5ff'],
  green: ['#06542c', '#8be0a6'],
  red: ['#bf211d', '#ffa095'],
}
/** One of those by its name, as a picture may be made in another light than the list for it
 * was. Anything else has a colour of its own. */
export type Pen = keyof typeof PENS | (string & {})

export const colourOf = (pen: Pen, isDark: boolean) =>
  pen in PENS ? PENS[pen as keyof typeof PENS][+isDark] : pen

/** A path that is filled, or as thick a line along it. Where a marker was dry, it goes
 * around the same spot twice, and `evenodd` leaves that out. */
export type Outline = [path: string, how?: number | 'evenodd']
/** A line of text. `middle` is how far down that is, halfway between its highest and its
 * lowest letters. */
export type Words = [
  ...[text: string, left: number, middle: number],
  ...[letters: number, pen: Pen, strength: number],
]
/** Where a path begins, and how much larger it is there, across and down. */
export type Stroke = [
  ...[outline: number, left: number, top: number, across: number, down: number],
  ...[pen: Pen, strength: number],
]

/**
 * All that is written on the board, as short as can be, for a picture of it. Places are in
 * pixels of the page, from the upper left corner of the board. Letters and outlines come
 * again and again, so each is there once, and told by where it is in its list.
 */
export type Ink = {
  /** How large the board is. */
  size: [width: number, height: number]
  /** The letters that some words are in, as CSS has it. */
  letters: string[]
  outlines: Outline[]
  words: Words[]
  strokes: Stroke[]
  /** The photo that hangs there, before it is turned a little. */
  photo?: {
    spot: [left: number, top: number, wide: number, high: number]
    address: string
    isDusk: boolean
  }
}
