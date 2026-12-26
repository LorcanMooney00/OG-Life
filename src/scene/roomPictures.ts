import type { Piece } from './walk'

// The wall, the floor and the shadows around the board, each drawn once on a canvas as
// small as the reader sees it on the way. As styles Chrome would draw them again and
// again, and larger than the screen, until a phone has no memory left for the board.

/** Dots for each pixel of the wall and of the shadows, and for each unit of the floor,
 * and how many there are at the most. */
const FINE = 0.5
const SOFT = 0.25
const ROUGH = 0.45
const MOST = 1e6
/** How wide the pictures of the plaster and of the floor are laid. */
const PLASTER = 480
const PLANKS = 1800
/** How far the pieces of the floor lie over each other. */
export const OVER = 6
/** How far around the board there may be any of its shadow. */
export const AROUND = 60

/** The wall in pixels of the screen, as at rest: how far it goes on beside the screen
 * and above it, and from where to where its lower part is panelled. */
export type WallSize = Record<
  'wide' | 'high' | 'reachLeft' | 'reachRight' | 'reachUp' | 'panel' | 'ground',
  number
>

const loaded = new Map<string, HTMLImageElement>()
const addressIn = (value: string) => /url\(["']?([^"')]+)/.exec(value)?.[1]
const FLOOR = '/board/floor.webp'
const CASTOR = '/board/castor.webp'

async function load(address: string) {
  const image = new Image()
  image.src = address
  await image.decode()
  loaded.set(address, image)
}

/** What the room looks like in the light that is chosen. */
function colours() {
  const style = getComputedStyle(document.documentElement)
  const [wall, skirting, lamp, dusk, night, left, right] = [
    ...['--wall', '--skirting', '--lamp', '--dusk', '--night'],
    ...['--post-left', '--post-right'],
  ].map((name) => style.getPropertyValue(name).trim())
  return { wall, skirting, lamp, dusk, night, posts: [left, right] }
}

/** Fetches whatever isn't here yet. Without a picture there is only its colour. The
 * stand is styled with its own, which are ready then when it comes into sight. */
export function loadRoom() {
  const { wall, skirting, posts } = colours()
  const styled = [wall, skirting, ...posts].map(addressIn)
  const missing = [FLOOR, CASTOR, ...styled].filter(
    (address) => address && !loaded.has(address),
  )
  return Promise.allSettled(missing.map((address) => load(address!)))
}

/** Something to draw with on a canvas that stands for so much, in its own measure. */
function penOn(
  canvas: HTMLCanvasElement,
  [width, height]: number[],
  [across, down]: number[],
) {
  canvas.width = Math.ceil(width * across)
  canvas.height = Math.ceil(height * down)
  const pen = canvas.getContext('2d')!
  pen.scale(canvas.width / width, canvas.height / height)
  return pen
}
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

/** The plaster, which begins at the corner of the screen, in the light of the lamp. */
function drawWall(
  canvas: HTMLCanvasElement,
  { wide, high, reachLeft, reachRight, reachUp }: WallSize,
  { wall, lamp }: ReturnType<typeof colours>,
) {
  const size = [reachLeft + wide + reachRight, reachUp + high]
  const pen = penOn(canvas, size, dots(FINE, size))
  pen.translate(reachLeft, reachUp)
  const plaster = loaded.get(addressIn(wall) ?? '')
  pen.fillStyle = laid(pen, plaster, PLASTER, wall.split(' ').at(-1)!)
  pen.fillRect(-reachLeft, -reachUp, size[0], size[1])
  pen.translate(wide * 0.3, 0)
  pen.scale(wide * 1.2, high * 0.9)
  const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1)
  for (const [, colour, at] of lamp.matchAll(/(#\w+)(?:\s+(\d+)%)?/g))
    light.addColorStop(Number(at ?? 0) / 100, colour)
  pen.fillStyle = light
  pen.fillRect(-9, -9, 18, 18)
}

/** The panelled part, down from the rail behind the tray, with the skirting at its
 * foot. It is the same all along, so it is only a strip that is made wider. */
function drawPanel(
  canvas: HTMLCanvasElement,
  { panel, ground }: Pick<WallSize, 'panel' | 'ground'>,
  { skirting }: ReturnType<typeof colours>,
) {
  const height = ground - panel
  const pen = penOn(canvas, [1, height], [4, 2])
  const image = loaded.get(addressIn(skirting) ?? '')
  if (!image) return
  for (const top of [0, height - 98]) {
    pen.drawImage(image, 0, 0, 6, 110, 0, top, 1, 37)
    pen.drawImage(image, 0, 110, 6, 214, 0, top + 36.67, 1, height)
  }
}

/** What the board keeps the light off, with the shadow that it has at rest. It is cast
 * by something beside the canvas, or it would be hollow. */
function drawCast(
  canvas: HTMLCanvasElement,
  { width, height, shadow }: { width: number; height: number; shadow: string },
) {
  const size = [width + 2 * AROUND, height + 2 * AROUND]
  const pen = penOn(canvas, size, dots(SOFT, size))
  const [colour] = /^\w+\([^)]*\)/.exec(shadow) ?? ['transparent']
  const [x, y, blur, spread] = [...shadow.matchAll(/(-?[\d.]+)px/g)].map(
    ([, n]) => Number(n),
  )
  const { a, d } = pen.getTransform()
  pen.shadowColor = colour
  pen.shadowBlur = blur * a
  pen.shadowOffsetX = (size[0] + x) * a
  pen.shadowOffsetY = y * d
  pen.fillRect(
    AROUND - size[0] - spread,
    AROUND - spread,
    width + 2 * spread,
    height + 2 * spread,
  )
}

/** The bookcase keeps the light off the wall beside it. */
function drawShade(
  canvas: HTMLCanvasElement,
  _: null,
  { dusk }: ReturnType<typeof colours>,
) {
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
  { dusk, night }: ReturnType<typeof colours>,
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

/** What is on each canvas. They leave with the board when a book is opened. */
const drawn = new WeakMap<HTMLCanvasElement, string>()

/** Draws all of it, except for what is there from the last time. */
export function drawRoom(
  around: HTMLElement,
  wall: WallSize,
  board: { width: number; height: number; shadow: string },
  floor: Piece[],
) {
  const colour = colours()
  const had = loaded.size
  // Once more with what is still on its way, as after another light was chosen.
  void loadRoom().then(() => {
    if (loaded.size > had) drawRoom(around, wall, board, floor)
  })
  const draw = <Size>(
    name: string,
    paint: (
      canvas: HTMLCanvasElement,
      size: Size,
      colour: ReturnType<typeof colours>,
    ) => void,
    ...sizes: Size[]
  ) =>
    around
      .querySelectorAll<HTMLCanvasElement>('canvas.' + name)
      .forEach((canvas, i) => {
        const next = JSON.stringify([sizes[i], colour, ...loaded.keys()])
        if (next === drawn.get(canvas)) return
        drawn.set(canvas, next)
        // The browser may empty it while the app is out of sight.
        canvas.oncontextrestored = () => drawn.delete(canvas)
        paint(canvas, sizes[i], colour)
      })
  const { panel, ground } = wall
  draw('far-wall', drawWall, wall)
  draw('far-panel', drawPanel, { panel, ground })
  draw('far-cast', drawCast, board)
  draw('beside-shade', drawShade, null)
  draw('beside-floor', drawFloor, ...floor)
}
