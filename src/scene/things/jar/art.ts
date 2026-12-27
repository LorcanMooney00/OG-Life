import { spotsOn, type Patch } from '../patch'
import { card, written, type Size } from './paint/card'
import { body, cap } from './paint/pen'
import { twine } from './paint/twine'

const SIZE: [wide: number, high: number] = [1024, 640]
const LABEL: Patch = [0, 0, 592, 262]
/** To the right of it are the caps of the pens, two by two and each lying on its side, with
 * once round it from the top down. */
const CAP: Size = [216, 98]
/** Under those is a length of twine, and beside that the plain colours, each of them as wide
 * and as high as `SPOT`. */
const TWINE: Patch = [LABEL[2], 2 * CAP[1], 320, 64]
const SPOT = 32
/** The rest is for the bodies of the pens, which lie there like their caps. */
const BODY: Size = [SIZE[0] / 2, (SIZE[1] - LABEL[3]) / 2]
/** Nothing is ever read from the outermost dots of a pen. */
const EDGE = 3

/** The inks are those of the pens on the ledge of the board, as strong as in its light. */
const inks = {
  blue: '#1b4db0',
  green: '#0a6a3a',
  red: '#cf2721',
  black: '#2b2f33',
}
export type Ink = keyof typeof inks
type Pen = CanvasRenderingContext2D
const all = Object.keys(inks) as Ink[]
const plain = { ...inks, twine: '#b8935c', card: '#d9c08c' }
export type Plain = keyof typeof plain
const names = Object.keys(plain) as Plain[]

/** How far round it the print of each is, counted from its clip. Those face all ways, and
 * with this the print faces the room, each a little differently. */
const turns: Record<Ink, number> = {
  blue: -0.094,
  green: -0.028,
  red: -0.143,
  black: 0.186,
}

/** The first two beside each other, and the others under them. */
const patchOf = (
  ink: Ink,
  [left, top]: [number, number],
  [wide, high]: Size,
): Patch => {
  const i = all.indexOf(ink)
  return [left + (i % 2) * wide, top + (i >> 1) * high, wide, high]
}
const bodyOf = (ink: Ink) => patchOf(ink, [0, LABEL[3]], BODY)
const capOf = (ink: Ink) => patchOf(ink, [LABEL[2], 0], CAP)
const spotAt = (name: Plain): Patch => {
  const i = names.indexOf(name)
  const [left, top, wide] = TWINE
  return [left + wide + (i % 3) * SPOT, top + (i > 2 ? SPOT : 0), SPOT, SPOT]
}

export const onLabel = spotsOn(LABEL, SIZE, 1)
/** So far along that part of the pen, and so far round it. */
export const onBody = (ink: Ink) => spotsOn(bodyOf(ink), SIZE, EDGE)
export const onCap = (ink: Ink) => spotsOn(capOf(ink), SIZE, EDGE)
export const spotOf = (name: Plain) => spotsOn(spotAt(name), SIZE)(0.5, 0.5)
const twineAt = spotsOn(TWINE, SIZE, EDGE)
/** So far along some twine, and so far round it. The drawing is 40 times as long as the twine
 * is thick to its middle, and 1 is its end. From there on it goes back again, so any number
 * will do and there is never a jump. */
export const onTwine = (along: number, round: number) =>
  twineAt(1 - Math.abs(1 - (Math.abs(along) % 2)), round)

/** What the pens, the label and the twine are made of, and what is written on them. */
export function jarArt() {
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = SIZE
  const pen = canvas.getContext('2d')!
  const on = (
    [x, y, wide, high]: Patch,
    draw: (pen: Pen, size: Size) => void,
    edge = 0,
  ) => {
    pen.save()
    pen.beginPath()
    pen.rect(x, y, wide, high)
    pen.clip()
    // What goes round and round goes on in its outermost dots.
    const once = high - 2 * edge
    for (const turn of edge ? [-1, 1, 0] : [0]) {
      pen.save()
      pen.translate(x, y + edge + turn * once)
      draw(pen, [wide, once])
      pen.restore()
    }
    pen.restore()
  }
  const [, , wide, high] = LABEL
  on(LABEL, card)
  // The ink is still by itself where the pens come later, for the card to show through it.
  on([0, high, wide, high], written)
  pen.globalCompositeOperation = 'multiply'
  pen.drawImage(canvas, 0, high, wide, high, 0, 0, wide, high)
  pen.globalCompositeOperation = 'source-over'

  for (const ink of all) {
    const look = { colour: inks[ink], turn: turns[ink] }
    on(bodyOf(ink), (p, size) => body(p, size, look), EDGE)
    on(capOf(ink), (p, size) => cap(p, size, look.colour), EDGE)
  }
  on(TWINE, twine, EDGE)
  for (const name of names) {
    pen.fillStyle = plain[name]
    pen.fillRect(...spotAt(name))
  }
  return canvas
}
