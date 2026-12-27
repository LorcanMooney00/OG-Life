import { spotsOn, type Patch } from '../patch'

const SIZE: [wide: number, high: number] = [1024, 640]
const LABEL: Patch = [0, 0, 592, 262]
/** One plain colour is as wide and as high. */
const SPOT = 56
/** A pen lies on its side in here, once round it from the top down: its body, and its cap. */
const ROW = 92
const FROM = SIZE[1] - 4 * ROW
const BODY = [0, 600] as const
const CAP = [608, 416] as const

/** The inks are those of the pens on the ledge of the board, as strong as in its light. */
const inks = {
  blue: '#1b4db0',
  green: '#0a6a3a',
  red: '#cf2721',
  black: '#2b2f33',
}
export type Ink = keyof typeof inks
const all = Object.keys(inks) as Ink[]
const plain = { ...inks, twine: '#b8935c', card: '#d9c08c' }
export type Plain = keyof typeof plain
const names = Object.keys(plain) as Plain[]

export const onLabel = spotsOn(LABEL, SIZE, 1)
const rowOf = (ink: Ink, [left, wide]: readonly [number, number]): Patch => [
  ...([left, FROM + all.indexOf(ink) * ROW] as const),
  ...([wide, ROW] as const),
]
/** So far along that part of the pen, and so far round it. */
export const onBody = (ink: Ink) => spotsOn(rowOf(ink, BODY), SIZE)
export const onCap = (ink: Ink) => spotsOn(rowOf(ink, CAP), SIZE)
const patchOf = (name: Plain): Patch => [
  LABEL[2] + 16 + names.indexOf(name) * SPOT,
  0,
  SPOT,
  SPOT,
]
export const spotOf = (name: Plain) => spotsOn(patchOf(name), SIZE)(0.5, 0.5)

type Pen = CanvasRenderingContext2D

/** Card with a soft grain and worn edges, and what is on the board written with a pen. */
function label(pen: Pen) {
  const [, , wide, high] = LABEL
  pen.fillStyle = '#f5e8c8'
  pen.fillRect(0, 0, wide, high)
  // Its fibres, always the same ones.
  for (let i = 0; i < 420; i++) {
    const [x, y] = [(i * 197.3) % wide, (i * 89.7) % high]
    pen.fillStyle = i % 2 ? 'rgb(120 84 40 / .07)' : 'rgb(255 255 255 / .16)'
    pen.fillRect(x, y, 5 + (i % 17), 1.5)
  }
  const worn = pen.createRadialGradient(
    ...([wide / 2, high / 2, high * 0.5] as const),
    ...([wide / 2, high / 2, wide * 0.56] as const),
  )
  worn.addColorStop(0, 'rgb(150 104 52 / 0)')
  worn.addColorStop(1, 'rgb(150 104 52 / .3)')
  pen.fillStyle = worn
  pen.fillRect(0, 0, wide, high)
  pen.strokeStyle = '#8b6f4a'
  pen.lineWidth = 5
  pen.strokeRect(17, 17, wide - 34, high - 34)
  pen.fillStyle = pen.strokeStyle = '#17429a'
  pen.textAlign = 'center'
  pen.font = '700 128px Kalam, cursive'
  pen.fillText('Overview', wide / 2, 168, wide - 64)
  // Underlined like the headings on the board.
  pen.lineWidth = 9
  pen.lineCap = 'round'
  pen.beginPath()
  pen.moveTo(98, 207)
  pen.quadraticCurveTo(wide / 2, 193, wide - 92, 202)
  pen.stroke()
}

/** White plastic with a printed band and what kind of pen it is. */
function body(pen: Pen, colour: string, [x, y, wide, high]: Patch) {
  pen.fillStyle = '#efeee9'
  pen.fillRect(x, y, wide, high)
  pen.fillStyle = colour
  // The end that it stands on, a fine band, and a broad one under the cap.
  for (const [from, to] of [
    [0, 0.05],
    [0.1, 0.115],
    [0.835, 0.93],
    [0.8, 0.815],
  ])
    pen.fillRect(x + from * wide, y, (to - from) * wide, high)
  pen.textAlign = 'left'
  pen.textBaseline = 'middle'
  pen.font = '700 34px "Source Sans 3", sans-serif'
  // Twice, for one of them to be in sight from anywhere.
  for (const at of [0.25, 0.75])
    pen.fillText('BOARD MARKER', x + 0.2 * wide, y + at * high, 0.54 * wide)
  pen.textBaseline = 'alphabetic'
}

/** Its colour goes all the way through, and is darker in the ridges that a thumb holds. */
function cap(pen: Pen, colour: string, [x, y, wide, high]: Patch) {
  pen.fillStyle = colour
  pen.fillRect(x, y, wide, high)
  const [from, to] = [x + 0.09 * wide, x + 0.46 * wide]
  for (let i = 0; i < 16; i++) {
    const top = y + (i / 16) * high
    pen.fillStyle = 'rgb(0 0 0 / .34)'
    pen.fillRect(from, top, to - from, 2.2)
    pen.fillStyle = 'rgb(255 255 255 / .16)'
    pen.fillRect(from, top + 2.2, to - from, 1.6)
  }
  pen.fillStyle = 'rgb(0 0 0 / .4)'
  pen.fillRect(x + 0.045 * wide, y, 4, high)
}

/** What is written on its label and printed on the pens. */
export function jarArt() {
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = SIZE
  const pen = canvas.getContext('2d')!
  label(pen)
  for (const ink of all) {
    body(pen, inks[ink], rowOf(ink, BODY))
    cap(pen, inks[ink], rowOf(ink, CAP))
  }
  for (const name of names) {
    pen.fillStyle = plain[name]
    pen.fillRect(...patchOf(name))
  }
  return canvas
}
