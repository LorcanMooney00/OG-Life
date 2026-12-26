import { spotsOn, type Patch } from '../patch'
import { beech } from './beech'
import { painting } from './painting'
import { sides } from './sides'
import { skins } from './skins'

const SIZE: [wide: number, high: number] = [512, 544]
const PAINTING: Patch = [0, 0, 512, 384]
/** The side of the canvas, with its upper end on the left. */
const SIDE: Patch = [0, 384, 384, 36]
/** The skins of the three tubes, with their caps on the left. */
const SKINS: Patch = [0, 420, 510, 60]
const BEECH: Patch = [0, 480, 512, 64]
/** One plain colour is as wide and as high. */
const SPOT = 32

/** Those are to the right of the side of the canvas. */
const plain = { cap: '#39302a', cream: '#eadfc8', tin: '#b9b3a6' }
export type Plain = keyof typeof plain
const names = Object.keys(plain) as Plain[]

export const onPainting = spotsOn(PAINTING, SIZE, 1)
export const onSide = spotsOn(SIDE, SIZE, 1.5)
export const onBeech = spotsOn(BEECH, SIZE, 1)
/** On the skin of one of the tubes. */
export const onSkin = (which: number) => {
  const [left, top, wide, high] = SKINS
  return spotsOn([left + (which * wide) / 3, top, wide / 3, high], SIZE)
}
const patchOf = (name: Plain): Patch => [
  SIDE[2] + names.indexOf(name) * SPOT,
  SIDE[1],
  SPOT,
  SPOT,
]
export const spotOf = (name: Plain) => spotsOn(patchOf(name), SIZE)(0.5, 0.5)

/** All that is painted or printed on the easel, the canvas and the tubes. */
export function easelArt() {
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = SIZE
  const pen = canvas.getContext('2d')!
  const on = (patch: Patch, draw: typeof beech) => {
    const [x, y, w, h] = patch
    pen.save()
    pen.beginPath()
    pen.rect(x, y, w, h)
    pen.clip()
    pen.translate(x, y)
    draw(pen, [w, h])
    pen.restore()
  }
  on(PAINTING, painting)
  on(SIDE, sides)
  on(SKINS, skins)
  on(BEECH, beech)
  for (const name of names) {
    pen.fillStyle = plain[name]
    pen.fillRect(...patchOf(name))
  }
  return canvas
}
