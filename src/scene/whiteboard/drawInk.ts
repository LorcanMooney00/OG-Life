import { image } from '../image'
import { drawPhoto } from './drawPhoto'
import { colourOf, type Ink } from './ink'

/** It is so many dots across, or down if that is more. */
const LARGE = 2048
/** So many milliseconds of a picture of the room go into this one, while it is drawn. */
const TAKES = 4

type Pen = CanvasRenderingContext2D
type Light = { isDark: boolean; photo?: HTMLImageElement }

/** Has the pen write in that place from now on, so much larger than usual. */
type Place = (left: number, top: number, across: number, down: number) => void

/** Draws one thing after another. In between it can wait. */
function* all(c: Pen, ink: Ink, place: Place, { isDark, photo }: Light) {
  if (ink.photo && photo) {
    const { spot, isDusk } = ink.photo
    place(spot[0], spot[1], 1, 1)
    drawPhoto(c, [spot[2], spot[3]], photo, { isDark, isDusk })
    yield
  }
  let had = -1
  let under = 0
  for (const [text, left, middle, letters, pen, strength] of ink.words) {
    if (letters !== had) {
      c.font = ink.letters[(had = letters)]
      const line = c.measureText(text)
      under = (line.fontBoundingBoxAscent - line.fontBoundingBoxDescent) / 2
    }
    place(left, middle + under, 1, 1)
    c.globalAlpha = strength
    c.fillStyle = colourOf(pen, isDark)
    c.fillText(text, 0, 0)
    yield
  }
  c.lineCap = c.lineJoin = 'round'
  const paths = ink.outlines.map(([path]) => new Path2D(path))
  for (const [nth, left, top, across, down, pen, strength] of ink.strokes) {
    const how = ink.outlines[nth][1]
    place(left, top, across, down)
    c.globalAlpha = strength
    c.fillStyle = c.strokeStyle = colourOf(pen, isDark)
    if (typeof how === 'number') {
      c.lineWidth = how
      c.stroke(paths[nth])
    } else c.fill(paths[nth], how)
    yield
  }
}

const nextPicture = () =>
  new Promise<void>((go) => requestAnimationFrame(() => go()))

/**
 * A picture of all that is written on the board. It is drawn a little at a time, as the
 * reader may be moving the room. Nothing comes of it if it `isOver` before it is done.
 */
export async function drawInk(
  ink: Ink,
  isDark: boolean,
  isOver: () => boolean,
) {
  const [photo] = await Promise.all([
    // Without it there is everything else.
    ink.photo?.address
      ? image(ink.photo.address).catch(() => undefined)
      : undefined,
    ...ink.letters.map((font) => document.fonts.load(font).catch(() => [])),
  ])
  if (isOver()) return
  const size = LARGE / Math.max(...ink.size)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(ink.size[0] * size)
  canvas.height = Math.round(ink.size[1] * size)
  const c = canvas.getContext('2d')!
  const place: Place = (left, top, across, down) =>
    c.setTransform(size * across, 0, 0, size * down, size * left, size * top)

  let until = performance.now() + TAKES
  const steps = all(c, ink, place, { isDark, photo })
  while (!steps.next().done) {
    if (performance.now() < until) continue
    await nextPicture()
    if (isOver()) {
      // Safari would keep the memory of it for a while.
      canvas.width = canvas.height = 0
      return
    }
    until = performance.now() + TAKES
  }
  return canvas
}
