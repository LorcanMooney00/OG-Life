import { chance } from '../../bricks/mosaic'
import { bands, SIZE } from './bands'
import { clouds, ridges, specks, streaks, type Strip } from './marks'

type Glaze = {
  colours: [far: number, colour: string][]
  /** How far down it runs, until it is too stiff. Below there the clay is bare. */
  ends: number
}
/** It breaks to brown at an edge, where it is thin, and gathers further down. */
const glazes: Record<'pot' | 'lid' | 'cup', Glaze> = {
  pot: {
    colours: [
      [0, '#6e4424'],
      [0.035, '#66502f'],
      [0.09, '#4a7365'],
      [0.3, '#326a63'],
      [0.62, '#205252'],
      [0.79, '#12393d'],
    ],
    ends: 0.79,
  },
  lid: {
    colours: [
      [0, '#74492a'],
      [0.14, '#56624a'],
      [0.3, '#2f6f6b'],
      [0.8, '#2b6664'],
      [0.9, '#5a5a3c'],
      [1, '#6e4424'],
    ],
    ends: 2,
  },
  cup: {
    colours: [
      [0, '#74492a'],
      [0.03, '#6a5534'],
      [0.1, '#417469'],
      [0.5, '#2b6664'],
      [0.76, '#174649'],
    ],
    ends: 0.77,
  },
}

/** The glaze on the stoneware, unrolled, the wood of the tray, and the cane. */
export function glazeArt() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const pen = canvas.getContext('2d')!
  let n = 0
  const some = (from: number, to: number) => from + (to - from) * chance(++n, 5)
  const strip = (band: keyof typeof bands): Strip => {
    const [top, foot] = bands[band]
    return { pen, top, foot, some }
  }
  for (const name of ['pot', 'lid', 'cup'] as const)
    fired(strip(name), glazes[name])
  wood(strip('wood'))
  cane(strip('cane'))
  return canvas
}

function fired(strip: Strip, { colours, ends }: Glaze) {
  const { pen, top, foot } = strip
  const high = foot - top
  pen.save()
  pen.beginPath()
  pen.rect(0, top - 4, SIZE, high + 8)
  pen.clip()
  // The bare clay, which the fire has toasted.
  pen.fillStyle = '#9a6c46'
  pen.fillRect(0, top - 4, SIZE, high + 8)
  const run = pen.createLinearGradient(0, top, 0, foot)
  for (const [far, colour] of colours) run.addColorStop(far, colour)
  // It ends a little further down here than there.
  const edge = new Path2D()
  edge.moveTo(-9, top - 9)
  for (let x = -9; x <= SIZE + 9; x += 3) {
    const a = (x / SIZE) * Math.PI * 2
    const wave = Math.sin(a * 3 + 1) + 0.7 * Math.sin(a * 7 + top)
    edge.lineTo(x, top + high * ends + wave * 1.7)
  }
  edge.lineTo(SIZE + 9, top - 9)
  pen.strokeStyle = '#5b3519'
  pen.lineWidth = 7
  pen.stroke(edge)
  pen.fillStyle = run
  pen.fill(edge)
  pen.clip(edge)
  for (const mark of [clouds, ridges, streaks, specks]) mark(strip)
  pen.restore()
}

function wood({ pen, top, foot, some }: Strip) {
  pen.fillStyle = '#94673d'
  pen.fillRect(0, top - 3, SIZE, foot - top + 6)
  for (let i = 0; i < 70; i++) {
    const y = some(top - 3, foot + 3)
    pen.strokeStyle = i % 3 ? 'rgba(58,32,14,.26)' : 'rgba(186,136,84,.24)'
    pen.lineWidth = some(0.5, 1.8)
    pen.beginPath()
    pen.moveTo(-5, y)
    pen.bezierCurveTo(170, y + some(-2, 2), 340, y + some(-2, 2), 520, y)
    pen.stroke()
  }
}

/** No two turns of it have the same colour. */
function cane({ pen, top, foot, some }: Strip) {
  for (let y = top - 2; y < foot + 2; y++) {
    pen.fillStyle = `hsl(${some(27, 33)} ${some(36, 46)}% ${some(38, 54)}%)`
    pen.fillRect(0, y, SIZE, 1)
  }
}
