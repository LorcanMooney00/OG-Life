import { Mesh, type Point } from '../../../geometry'
import { BRASS } from '../../../shaders'
import type { Part } from '../../shapes'

const [WIDE, HIGH] = [512, 88]
/** How far each of its corners is cut out. */
const NOTCH = 20

/** The plate on the foot, for \`art\`. Everything around it is left out. */
export function plaqueArt() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDE
  canvas.height = HIGH
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#d8d2c4'
  pen.fillRect(0, 0, WIDE, HIGH)
  pen.strokeStyle = '#57503f'
  pen.lineWidth = 4
  pen.strokeRect(14, 12, WIDE - 28, HIGH - 24)
  pen.fillStyle = '#221c14'
  for (const x of [30, WIDE - 30]) {
    pen.beginPath()
    pen.arc(x, HIGH / 2, 5, 0, Math.PI * 2)
    pen.fill()
  }
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.font = '700 38px Literata, Georgia, serif'
  pen.letterSpacing = '3px'
  pen.fillText('WARMTH · PEACE · HOME', WIDE / 2, HIGH / 2 + 3, WIDE - 84)
  return canvas
}

/** Bent around the foot, this far from its middle and this high up. */
export function plaque(
  radius: number,
  [low, high]: [number, number],
  turn: number,
): Part {
  const tall = high - low
  const half = ((tall * WIDE) / HIGH / radius) * 0.5
  const mesh = new Mesh()
  const piece = (from: [number, number], to: [number, number], cells: number) =>
    mesh.grid(cells, 1, (u, v) => {
      const s = from[0] + (to[0] - from[0]) * u
      const t = from[1] + (to[1] - from[1]) * v
      const a = turn + (s * 2 - 1) * half
      const out: Point = [Math.sin(a), 0.12 + 0.25 * (v - 0.5), Math.cos(a)]
      const lean = radius + 0.9 - 0.29 * tall * t
      return [
        [out[0] * lean, low + tall * t, out[2] * lean],
        out,
        s,
        1 - t,
        0.9 + 0.5 * t,
      ]
    })
  const [a, b] = [NOTCH / WIDE, NOTCH / HIGH]
  piece([a, 0], [1 - a, 1], 16)
  piece([0, b], [a, 1 - b], 1)
  piece([1 - a, b], [1, 1 - b], 1)
  return { mesh, kind: BRASS, art: 'plaque', colour: '#7f8694' }
}
