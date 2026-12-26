import type { Shot } from './shots'

/** How many places within a dot it is looked at from, and how much finer the picture is
 * that it is compared with. */
const [PLACES, FINER] = [8, 6]

type Draw = (shot: Shot, dots: number, nudge?: number) => HTMLCanvasElement

/** The dots of a picture, `finer` of them each way made into one. */
function dotsOf(canvas: HTMLCanvasElement, finer: number) {
  const [wide, high] = [canvas.width / finer, canvas.height / finer]
  const copy = document.createElement('canvas')
  copy.width = canvas.width
  copy.height = canvas.height
  const pen = copy.getContext('2d', { willReadFrequently: true })!
  pen.drawImage(canvas, 0, 0)
  const { data } = pen.getImageData(0, 0, copy.width, copy.height)
  const dots = new Float32Array(wide * high * 3)
  for (let y = 0; y < copy.height; y++)
    for (let x = 0; x < copy.width; x++) {
      const at = (Math.floor(y / finer) * wide + Math.floor(x / finer)) * 3
      for (let i = 0; i < 3; i++)
        dots[at + i] += data[(y * copy.width + x) * 4 + i] / finer ** 2
    }
  return { dots, wide, high }
}

/** Mixes each dot with those around it, as an eye does. What is only less sharp than it
 * should be doesn't count then, but what changes its brightness does. */
function soften(dots: Float32Array, wide: number, high: number) {
  for (const step of [3, wide * 3, 3, wide * 3]) {
    const from = dots.slice()
    for (let at = 0; at < dots.length; at++)
      dots[at] =
        from[at] / 2 +
        ((from[at - step] ?? from[at]) + (from[at + step] ?? from[at])) / 4
  }
  return dots.subarray(0, wide * high * 3)
}

/** Shows where a picture flickers while everything glides by, and by how much, in steps
 * of 255: how far each spot goes back and forth around what it should be. */
export function steady(draw: Draw, shot: Shot) {
  const offs = Array.from({ length: PLACES }, (_, i) => {
    const nudge = i / PLACES / shot.dots
    const is = dotsOf(draw(shot, shot.dots, nudge), 1)
    const should = dotsOf(draw(shot, shot.dots * FINER, nudge), FINER)
    const off = is.dots.map((n, at) => n - should.dots[at])
    return { ...is, off: soften(off, is.wide, is.high) }
  })
  const { wide, high } = offs[0]
  const map = document.createElement('canvas')
  map.width = wide
  map.height = high
  const pen = map.getContext('2d')!
  const picture = pen.createImageData(wide, high)
  const all: number[] = []
  for (let at = 0; at < wide * high; at++) {
    let most = 0
    for (let i = 0; i < 3; i++) {
      const values = offs.map(({ off }) => off[at * 3 + i])
      const mean = values.reduce((sum, n) => sum + n, 0) / PLACES
      const spread = values.reduce((sum, n) => sum + (n - mean) ** 2, 0)
      most = Math.max(most, Math.sqrt(spread / PLACES))
    }
    all.push(most)
    const seen = Math.min(255, most * 25)
    picture.data.set([seen, seen, seen, 255], at * 4)
  }
  pen.putImageData(picture, 0, 0)
  const sorted = all.sort((a, b) => a - b)
  const [half, most, top] = [0.5, 0.99, 1].map(
    (part) => sorted[Math.round((sorted.length - 1) * part)],
  )
  return { map, half, most, top }
}
