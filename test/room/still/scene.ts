import { lookOf } from '../../../src/lib/notebooks'
import type { Point } from '../../../src/scene/geometry'
import { plain } from '../../../src/scene/image'
import { dressLibrary, prepareLibrary } from '../../../src/scene/library'
import type { Frame } from '../../../src/scene/renderer'
import { FILES, type Materials } from '../../../src/scene/room/materials'
import { planOf, type Pens, type Plan } from '../../../src/scene/room/plan'
import type { Shelf } from '../../../src/scene/shelf'
import { hungIn, sizeBeside } from '../../../src/scene/size'
import { standing } from '../../../src/scene/walk'
import { DAY, EVENING } from '../../../src/scene/whiteboard/laminate'
import { PENS } from '../../../src/components/board/still'
import { made, type Dots } from './dots'

/** What the room is drawn from, by the names that the scene has for it. */
const NAMES = {
  wall: 'plaster',
  panelling: 'panelling',
  brass: 'board-brass',
  walnut: 'board-walnut',
  enamel: 'board-enamel',
  pens: 'pens',
  eraser: 'eraser',
}
export type Part = keyof typeof NAMES

/** A screen with the board on it, in pixels of the page. */
export type Screen = {
  size: [wide: number, high: number]
  board: [wide: number, high: number]
  /** How far down the board begins, and where on it each pen lies. */
  top: number
  pens: Pens
  /** From where each part of the board is looked at, see `tilt`: its ends, its upper
   * rail, and its foot. */
  tilts: { side: number; up: number; down: number }
  isDark: boolean
}

/** A piece of what one sees. */
export type Piece = {
  /** Its upper left corner, from that of the board, in pixels of the page. */
  from: [x: number, y: number]
  size: [wide: number, high: number]
  /** How many dots there are for each of those. */
  dots: number
  /** From where it is looked at: how far beside and under the middle of the screen it
   * is, for each step that the reader is away. */
  tilt?: [x: number, y: number]
  /** What is there. The rest still keeps the light off, but for what is taken away. */
  parts: Part[]
  without?: 'board' | 'pens'
  /** What of it is as large as on the page, and where the page has it: the enamel, the
   * wall behind that, or the pens before it. */
  on?: 'board' | 'wall' | 'pens'
  /** What one sees where nothing is, from 0 to 1. */
  behind?: number
  /** Whether nothing has any grain or relief, for the light alone to show, and whether the
   * laminate shows no windows and lamps either. */
  isPlain?: boolean
  isDull?: boolean
}

const nobody = {
  ...{ books: undefined, hand: undefined, paper: undefined },
  title: '',
}
dressLibrary(lookOf(nobody, { name: 'One' }, [{ name: 'Other' }]))
const library = await prepareLibrary()
if (!library) throw new Error('Nothing to draw with')
export const { renderer } = library
const { shelf } = library as unknown as { shelf: Shelf }
const { gl } = renderer.stage

/** Hangs the board there without the page, and says how to draw pieces of all that. */
export function hang({ size, board, top, pens, isDark }: Screen) {
  document.documentElement.dataset.appearance = isDark ? 'dark' : 'light'
  renderer.resize(...size)
  shelf.build()
  const [width, height] = board
  const larger = sizeBeside(shelf.room!, height)
  const bookcase = hungIn(shelf.room!, larger)
  const spot = { left: 0, top, width, height }
  const held = { spot, zoom: 1, above: 132 }
  const stands = standing(bookcase, [...size, renderer.eye], held)
  const lie = Object.entries(pens).map(([pen, at]) => [pen, stands.left + at])
  const plan = planOf(bookcase, stands, Object.fromEntries(lie))
  const { left, right } = plan.board
  const far = {
    // So far up that its shade doesn't reach the wall.
    board: { board: { ...plan.board, top: 1e5, foot: 1e5 - 1, left, right } },
    pens: { pens: { blue: -1e5, green: -1e5, black: -1e5 } },
  }
  const look: Look = (piece) => {
    const { without, isPlain, isDull } = piece
    const now = without ? { ...plan, ...far[without] } : { ...plan }
    const drawn = () => draw(piece, now, plan)
    const seen = () => (isPlain ? madeOf(PLAIN, drawn) : drawn())
    return isDull ? dulled(seen) : seen()
  }
  return { look, plan, eye: renderer.eye }
}

/** Draws a piece of the room, at its place in the `usual` one. */
function draw(
  { from, size, dots, tilt = [0, 0], parts, on = 'board', behind = 0 }: Piece,
  room: Plan,
  { board, wall }: Plan,
) {
  const [x, y] = from.map((n, i) => n + size[i] / 2)
  const { canvas, stage, eye, width, height, painters } = renderer
  for (const painter of painters) painter.arrange(room)
  canvas.width = Math.round(size[0] * dots)
  canvas.height = Math.round(size[1] * dots)
  const [aside, up] = [tilt[0] * eye, -tilt[1] * eye]
  const shift: Point = [
    aside - board.left - x,
    up - board.top + y,
    -{ board: board.front, wall, pens: board.front + PENS }[on],
  ]
  // Only this piece of the screen, as large as the whole canvas.
  const camera = renderer.camera()
  for (const [row, long, part, middle] of [
    [0, width, size[0], aside],
    [1, height, size[1], up],
  ])
    for (let i = 0; i < 16; i += 4)
      camera[i + row] =
        (long / part) *
        (camera[i + row] - ((2 * middle) / long) * camera[i + 3])

  const { shapes } = stage
  const solids = parts.map((part) => renderer.saved(NAMES[part]))
  stage.shapes = (items, program) =>
    shapes(
      items.filter(({ solid }) => solids.includes(solid)),
      program,
    )
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.clearColor(behind, behind, behind, 1)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  const frame = { camera, eye, width: size[0], height: size[1] } as Frame
  for (const painter of painters) painter.draw(frame, shift)
  stage.shapes = shapes
  gl.clearColor(0, 0, 0, 0)
  return read()
}

/** Draws a piece of the room. */
export type Look = (piece: Piece) => Dots

/** What is on the canvas. */
function read(): Dots {
  const { width, height } = renderer.canvas
  // The canvas has it upside down.
  const upside = new Uint8Array(4 * width * height)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, upside)
  return made(width, height, (x, y) => {
    const i = 4 * ((height - 1 - y) * width + x)
    return [upside[i], upside[i + 1], upside[i + 2], 1]
  })
}

/** Stuffs without any grain or relief. The walnut has the mean of its print, and no pores. */
const PLAIN = {
  ...{ plaster: FILES.plaster, enamel: FILES.enamel, paint: FILES.paint },
  walnut: 'rgb(118 76 52 / 0.502)',
}
/** Draws for a reader with nothing but walls behind them. */
export function dulled<T>(drawn: () => T) {
  const looks = [DAY, EVENING]
  const had = looks.map((look) => ({ ...look }))
  const nothing = [0, 0, 0]
  const bare = { frame: nothing, glass: nothing, around: nothing }
  for (const look of looks)
    Object.assign(look, bare, { lamp: nothing, glow: nothing })
  try {
    return drawn()
  } finally {
    looks.forEach((look, i) => Object.assign(look, had[i]))
  }
}

/** Draws with everything made of those instead. */
function madeOf(
  tones: Partial<Record<keyof Materials, string>>,
  drawn: () => Dots,
) {
  const { materials, noises } = renderer
  const had = { ...materials }
  for (const [name, tone] of Object.entries(tones))
    materials[name as keyof Materials] = renderer.picture(plain(tone))
  Object.assign(renderer, {
    noises: renderer.picture(plain('#808080')).texture,
  })
  try {
    return drawn()
  } finally {
    Object.assign(materials, had)
    Object.assign(renderer, { noises })
  }
}
