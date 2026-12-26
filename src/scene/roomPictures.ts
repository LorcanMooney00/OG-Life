import {
  addressIn,
  colours,
  FLOOR,
  loaded,
  loadRoom,
  penOn,
  type Colours,
} from './roomArt'
import type { Piece } from './walk'

// The wall, the floor and the shadows, each drawn once on a canvas as
// small as the reader sees it on the way. As styles Chrome would draw them again and
// again, and larger than the screen, until a phone has no memory left for the board.

/** Dots for each pixel of the wall and of the shadows, and for each unit of the floor,
 * and how many there are at the most. */
const FINE = 0.5
const SOFT = 0.5
const ROUGH = 0.45
const MOST = 1e6
/** So wide and high it is laid out at the least, for its edges not to be blurred. */
const LEAST = 64
/** How wide the pictures of the plaster and of the floor are laid. */
const PLASTER = 480
const PLANKS = 1800
/** Where the light on the wall is from the corner of the board, and how large, as in
 * `whiteboard.css`. */
const LAMP = [320, -60, 1100, 800]
/** How far the pieces of the floor lie over each other. */
export const OVER = 6
/** How far around the board there may be any of its shadow. */
export const AROUND = 60

/** The wall in pixels of the page, from the middle of that as at rest: from where to
 * where it goes, from where to where its lower part is panelled, and where the corner
 * of the board is. */
export type WallSize = Record<
  'from' | 'to' | 'up' | 'panelTop' | 'ground' | 'cornerLeft' | 'cornerTop',
  number
>

type BoardSize = { width: number; height: number; shadow: string }
/** What is in sight at rest: its corner, with that of all of the board, and how far
 * below that the rail is. */
export type EndSize = BoardSize &
  Record<'left' | 'top' | 'cornerLeft' | 'cornerTop' | 'rail', number>

const dots = (fine: number, [width, height]: number[]) => {
  const each = Math.min(fine, Math.sqrt(MOST / width / height))
  return [each, each]
}

/** Lays a picture next to itself, so wide, from where the pen is. */
function laid(
  pen: CanvasRenderingContext2D,
  image: HTMLImageElement | undefined,
  width: number,
  otherwise: string,
) {
  if (!image) return otherwise
  // Made small first, as a pattern would only take one dot out of many.
  const tile = document.createElement('canvas')
  const { a } = pen.getTransform()
  tile.width = Math.max(1, Math.round(width * a))
  tile.height = Math.max(
    1,
    Math.round((tile.width * image.height) / image.width),
  )
  const small = tile.getContext('2d')!
  small.imageSmoothingQuality = 'high'
  small.drawImage(image, 0, 0, tile.width, tile.height)
  const pattern = pen.createPattern(tile, 'repeat')!
  pattern.setTransform(new DOMMatrix().scale(width / tile.width))
  return pattern
}

/** The plaster in the light of the lamp, both from the corner of the board, on as much
 * of the wall as that. */
function plaster(
  pen: CanvasRenderingContext2D,
  { cornerLeft, cornerTop }: Pick<WallSize, 'cornerLeft' | 'cornerTop'>,
  [left, top, width, height]: number[],
  { wall, lamp }: Colours,
) {
  pen.save()
  pen.translate(cornerLeft, cornerTop)
  const image = loaded.get(addressIn(wall) ?? '')
  pen.fillStyle = laid(pen, image, PLASTER, wall.split(' ').at(-1)!)
  pen.fillRect(left - cornerLeft, top - cornerTop, width, height)
  const [x, y, across, down] = LAMP
  pen.translate(x, y)
  pen.scale(across, down)
  const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1)
  for (const [i, stop] of lamp.split(',').entries()) {
    const [colour, at = i ? '100%' : '0%'] = stop.trim().split(/\s+/)
    light.addColorStop(parseFloat(at) / 100, colour)
  }
  pen.fillStyle = light
  pen.fillRect(-1, -1, 2, 2)
  pen.restore()
}

/** The shadows of a board that is there, as large as that. They are cast by something
 * far beside the canvas, or they would be hollow. */
function shade(
  pen: CanvasRenderingContext2D,
  [left, top, width, height]: number[],
  shadow: string,
) {
  const aside = 2 * width
  const { a, d } = pen.getTransform()
  pen.save()
  for (const one of shadow.split(/,(?![^(]*\))/)) {
    const [colour] = /\w+\([^)]*\)/.exec(one) ?? ['transparent']
    const [x, y, blur, spread] = [...one.matchAll(/(-?[\d.]+)px/g)].map(
      ([, n]) => Number(n),
    )
    pen.shadowColor = colour
    pen.shadowBlur = blur * a
    pen.shadowOffsetX = (aside + x) * a
    pen.shadowOffsetY = y * d
    pen.fillRect(
      left - aside - spread,
      top - spread,
      width + 2 * spread,
      height + 2 * spread,
    )
  }
  pen.restore()
}

function drawWall(
  canvas: HTMLCanvasElement,
  { from, to, up, ground, ...corner }: WallSize,
  colour: Colours,
) {
  const size = [to - from, ground - up]
  const pen = penOn(canvas, size, dots(FINE, size))
  pen.translate(-from, -up)
  plaster(pen, corner, [from, up, ...size], colour)
}

/** The panelled part, down from the rail behind the tray, with the skirting at its
 * foot. It is the same all along, so it is only a strip that is made wider. */
function drawPanel(
  canvas: HTMLCanvasElement,
  { panelTop, ground }: Pick<WallSize, 'panelTop' | 'ground'>,
  { skirting }: Colours,
) {
  const height = ground - panelTop
  const pen = penOn(canvas, [1, height], [4, 2])
  const image = loaded.get(addressIn(skirting) ?? '')
  if (!image) return
  for (const top of [0, height - 98]) {
    pen.drawImage(image, 0, 0, 6, 110, 0, top, 1, 37)
    pen.drawImage(image, 0, 110, 6, 214, 0, top + 36.67, 1, height)
  }
}

/** What the board keeps the light off, with the shadows that it has at rest. */
function drawCast(
  canvas: HTMLCanvasElement,
  { width, height, shadow }: BoardSize,
) {
  const size = [width + 2 * AROUND, height + 2 * AROUND]
  const pen = penOn(canvas, size, dots(SOFT, size))
  shade(pen, [AROUND, AROUND, width, height], shadow)
}

/** All of the wall that is in sight at rest, as sharp as it is then. */
function drawEnd(canvas: HTMLCanvasElement, end: EndSize, colour: Colours) {
  const { left, top, width, height, cornerLeft, cornerTop, shadow } = end
  const size = [-2 * left, -2 * top]
  const pen = penOn(canvas, size, dots(devicePixelRatio, size))
  pen.translate(-left, -top)
  plaster(pen, end, [left, top, ...size], colour)
  const image = loaded.get(addressIn(colour.skirting) ?? '')
  const rail = cornerTop + height + end.rail
  if (image) pen.drawImage(image, left, rail, size[0], 120)
  pen.fillStyle = colour.panel
  pen.fillRect(left, rail + 120, size[0], size[1])
  shade(pen, [cornerLeft, cornerTop, width, height], shadow)
}

/** The bookcase keeps the light off the wall beside it. */
function drawShade(canvas: HTMLCanvasElement, _: null, { dusk }: Colours) {
  const pen = penOn(canvas, [1, 1], [64, 64])
  const across = pen.createLinearGradient(0, 0, 1, 0)
  const stops = { 0: 0.5, 0.22: 0.24, 0.55: 0.08, 1: 0 }
  for (const [at, dark] of Object.entries(stops))
    across.addColorStop(Number(at), `rgb(${dusk} / ${dark})`)
  pen.fillStyle = across
  pen.fillRect(0, 0, 1, 1)
  const down = pen.createLinearGradient(0, 0, 0, 0.14)
  down.addColorStop(0, 'transparent')
  down.addColorStop(1, '#000')
  pen.globalCompositeOperation = 'destination-in'
  pen.fillStyle = down
  pen.fillRect(0, 0, 1, 1)
}

/** It is one floor, whichever piece of it this is, and darker close to the wall. */
function drawFloor(
  canvas: HTMLCanvasElement,
  { from, to, begins, deep }: Piece,
  { dusk, night }: Colours,
) {
  const size = [to - from + OVER, deep + OVER]
  const pen = penOn(canvas, size, dots(ROUGH, size))
  pen.translate(-from, -begins)
  const near = pen.createLinearGradient(0, 0, 0, 180)
  near.addColorStop(0, `rgb(${dusk} / 0.55)`)
  near.addColorStop(1, `rgb(${dusk} / 0)`)
  for (const paint of [
    laid(pen, loaded.get(FLOOR), PLANKS, '#704d38'),
    near,
    night,
  ]) {
    pen.fillStyle = paint
    pen.fillRect(from, begins, size[0], size[1])
  }
}

/** Lays it out no larger than its dots are, and the styles make it as large as it is to
 * be. Android draws a canvas as large as it is laid out, however few dots it has: it had
 * no memory left for the board, and nothing past 8192 dots. */
function layOut({ width, height, style }: HTMLCanvasElement) {
  const size = { wide: width, high: height }
  for (const [name, dots] of Object.entries(size))
    style.setProperty(
      '--' + name,
      String(Math.max(LEAST, dots / devicePixelRatio)),
    )
}

/** What is on each canvas. They leave with the board when a book is opened. */
const drawn = new WeakMap<HTMLCanvasElement, string>()

/** Draws all of it, except for what is there from the last time. */
export function drawRoom(
  around: HTMLElement,
  wall: WallSize,
  board: BoardSize,
  end: EndSize,
  floor: Piece[],
) {
  const colour = colours()
  const had = loaded.size
  // Once more with what is still on its way, as after another light was chosen.
  void loadRoom().then(() => {
    if (loaded.size > had) drawRoom(around, wall, board, end, floor)
  })
  const draw = <Size>(
    name: string,
    paint: (canvas: HTMLCanvasElement, size: Size, colour: Colours) => void,
    ...sizes: Size[]
  ) =>
    around
      .querySelectorAll<HTMLCanvasElement>('canvas.' + name)
      .forEach((canvas, i) => {
        const next = JSON.stringify([sizes[i], colour, ...loaded.keys()])
        if (next !== drawn.get(canvas)) {
          drawn.set(canvas, next)
          // The browser may empty it while the app is out of sight.
          canvas.oncontextrestored = () => drawn.delete(canvas)
          paint(canvas, sizes[i], colour)
        }
        layOut(canvas)
      })
  const { panelTop, ground } = wall
  draw('far-wall', drawWall, wall)
  draw('far-panel', drawPanel, { panelTop, ground })
  draw('far-cast', drawCast, board)
  draw('far-end', drawEnd, end)
  draw('beside-shade', drawShade, null)
  draw('beside-floor', drawFloor, ...floor)
}
