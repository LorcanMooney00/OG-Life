import { spotsOn, type Patch } from '../patch'

const SIZE: [wide: number, high: number] = [512, 288]
const LABEL: Patch = [0, 0, 512, 226]
/** One plain colour is as wide and as high. */
const SPOT = 48

/** The inks are those of the pens on the ledge of the board. */
const plain = {
  blue: '#17429a',
  green: '#06542c',
  red: '#bf211d',
  black: '#24282b',
  white: '#e4e2db',
  enamel: '#d9dcd8',
  rim: '#1c3a63',
  inside: '#3a3a3a',
  twine: '#b99a6b',
  card: '#e9d9b2',
}
export type Plain = keyof typeof plain
const names = Object.keys(plain) as Plain[]

export const onLabel = spotsOn(LABEL, SIZE, 1)
const patchOf = (name: Plain): Patch => [
  names.indexOf(name) * SPOT,
  SIZE[1] - SPOT,
  SPOT,
  SPOT,
]
export const spotOf = (name: Plain) => spotsOn(patchOf(name), SIZE)(0.5, 0.5)

/** What is written on its label, and the colours of all the rest. */
export function jarArt() {
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = SIZE
  const pen = canvas.getContext('2d')!
  const [, , wide, high] = LABEL
  pen.fillStyle = '#f6e9c6'
  pen.fillRect(...LABEL)
  pen.strokeStyle = '#8b6f4a'
  pen.lineWidth = 5
  pen.strokeRect(14, 14, wide - 28, high - 28)
  pen.fillStyle = pen.strokeStyle = plain.blue
  pen.textAlign = 'center'
  pen.font = '700 112px Kalam, cursive'
  pen.fillText('Overview', wide / 2, 146, wide - 56)
  // Underlined like the headings on the board.
  pen.lineWidth = 8
  pen.lineCap = 'round'
  pen.beginPath()
  pen.moveTo(84, 178)
  pen.quadraticCurveTo(wide / 2, 166, wide - 80, 174)
  pen.stroke()
  for (const name of names) {
    pen.fillStyle = plain[name]
    pen.fillRect(...patchOf(name))
  }
  return canvas
}
