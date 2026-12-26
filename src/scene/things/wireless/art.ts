import { spotsOn, type Patch } from '../patch'
import { dial } from './scales'

const SIZE: [wide: number, high: number] = [512, 288]
const CLOTH: Patch = [0, 0, 256, 256]
const DIAL: Patch = [256, 0, 256, 256]
/** One plain colour is as wide and as high. */
const SPOT = 32

/** What is turned, and the mark on a knob. */
const plain = { knob: '#3a2116', mark: '#e9d9b4', foot: '#2a1810' }
export type Plain = keyof typeof plain
const names = Object.keys(plain) as Plain[]

const patchOf = (name: Plain): Patch => [
  names.indexOf(name) * SPOT,
  SIZE[1] - SPOT,
  SPOT,
  SPOT,
]
export const spotOf = (name: Plain) => spotsOn(patchOf(name), SIZE)(0.5, 0.5)
export const onCloth = spotsOn(CLOTH, SIZE)
export const onDial = spotsOn(DIAL, SIZE)

/** The cloth, the dial, and those colours below them. */
export function wirelessArt() {
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = SIZE
  const pen = canvas.getContext('2d')!
  cloth(pen, CLOTH)
  dial(pen, DIAL)
  for (const name of names) {
    pen.fillStyle = plain[name]
    pen.fillRect(...patchOf(name))
  }
  return canvas
}

/** Two threads over two, in gold on brown, and a little darker where the loudspeaker is
 * behind it. */
function cloth(pen: CanvasRenderingContext2D, [x, y, w, h]: Patch) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 32
  const thread = tile.getContext('2d')!
  thread.fillStyle = '#80582e'
  thread.fillRect(0, 0, 32, 32)
  const tones = ['#dcb878', '#cfa661', '#ecd19c', '#c59a53']
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const over = ((col + row) >> 1) % 2
      thread.fillStyle = tones[(col * 3 + row * 5 + over) % 4]
      if (over) thread.fillRect(col * 4, row * 4 + 0.6, 4, 2.8)
      else thread.fillRect(col * 4 + 0.6, row * 4, 2.8, 4)
    }
  pen.fillStyle = pen.createPattern(tile, 'repeat')!
  pen.fillRect(x, y, w, h)
  const [cx, cy] = [x + w / 2, y + h / 2]
  const behind = pen.createRadialGradient(cx, cy, w * 0.2, cx, cy, w * 0.52)
  behind.addColorStop(0, 'rgba(48,26,12,.36)')
  behind.addColorStop(0.6, 'rgba(48,26,12,.26)')
  behind.addColorStop(1, 'rgba(48,26,12,0)')
  pen.fillStyle = behind
  pen.fillRect(x, y, w, h)
}
