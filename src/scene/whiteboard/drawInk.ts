import { image } from '../image'
import { colourOf, type Ink } from './ink'

/** It is at most so many dots across, and down. */
export const LARGEST = 2048
/** So many milliseconds of a picture of the room go into this one, while it is drawn. */
const TAKES = 4
/** The photo: how far it is turned, its white edge, what it looks like at dusk, and the
 * magnet that holds it. */
const TURNED = (1.4 * Math.PI) / 180
const EDGE = 6
const PAPER = ['#fdfaf1', '#e6dfd0']
const DUSK = '#72445a'
const MAGNET = { colour: '#3a4145', round: 10, down: 3 }

type Pen = CanvasRenderingContext2D
type Light = { isDark: boolean; photo?: HTMLImageElement }
type Look = { isDark: boolean; isPhone: boolean }

/** How much larger than on the page it is drawn: no larger on a phone, where nobody could
 * tell, and as large as there is room for elsewhere. */
export const sizeOf = ([width, height]: Ink['size'], isPhone: boolean) =>
  Math.min(isPhone ? 1 : 2, LARGEST / Math.max(width, height))

/** Has the pen write in that place from now on, so much larger than usual. */
type Place = (left: number, top: number, across: number, down: number) => void

/** Draws one thing after another. In between it can wait. */
function* all(c: Pen, ink: Ink, place: Place, { isDark, photo }: Light) {
  if (ink.photo && photo) {
    const { spot, isDusk } = ink.photo
    place(spot[0], spot[1], 1, 1)
    hang(c, [spot[2], spot[3]], photo, { isDark, isDusk })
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
    const thick = ink.outlines[nth][1]
    place(left, top, across, down)
    c.globalAlpha = strength
    c.fillStyle = c.strokeStyle = colourOf(pen, isDark)
    if (thick) {
      c.lineWidth = thick
      c.stroke(paths[nth])
    } else c.fill(paths[nth])
    yield
  }
}

function hang(
  c: Pen,
  [wide, high]: [number, number],
  photo: HTMLImageElement,
  { isDark, isDusk }: { isDark: boolean; isDusk: boolean },
) {
  c.translate(wide / 2, high / 2)
  c.rotate(TURNED)
  c.translate(-wide / 2, -high / 2)
  c.fillStyle = PAPER[+isDark]
  c.fillRect(0, 0, wide, high)
  const { naturalWidth, naturalHeight } = photo
  const [w, h] = [wide - 2 * EDGE, high - 2 * EDGE]
  // It fills all that is within the edge, and what is more than that is cut off.
  const by = Math.max(w / naturalWidth, h / naturalHeight)
  const from = [naturalWidth - w / by, naturalHeight - h / by].map((n) => n / 2)
  c.fillStyle = DUSK
  c.fillRect(EDGE, EDGE, w, h)
  if (isDusk) c.globalCompositeOperation = 'luminosity'
  c.drawImage(photo, from[0], from[1], w / by, h / by, EDGE, EDGE, w, h)
  c.globalCompositeOperation = 'source-over'
  c.fillStyle = MAGNET.colour
  c.beginPath()
  c.arc(wide / 2, MAGNET.down, MAGNET.round, 0, 2 * Math.PI)
  c.fill()
}

const nextPicture = () =>
  new Promise<void>((go) => requestAnimationFrame(() => go()))

/**
 * A picture of all that is written on the board. It is drawn a little at a time, as the
 * reader may be moving the room. Nothing comes of it if it `isOver` before it is done.
 */
export async function drawInk(
  ink: Ink,
  { isDark, isPhone }: Look,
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
  const size = sizeOf(ink.size, isPhone)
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
