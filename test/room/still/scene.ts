import { lookOf } from '../../../src/lib/notebooks'
import { cameraOf, QUARTER } from '../../../src/scene/eyes'
import type { Point } from '../../../src/scene/geometry'
import { plain } from '../../../src/scene/image'
import { dressLibrary, prepareLibrary } from '../../../src/scene/library'
import { SEES, type Frame } from '../../../src/scene/renderer'
import { folded } from '../../../src/scene/room/fold'
import { lookIn } from '../../../src/scene/room/looks'
import { FILES, type Materials } from '../../../src/scene/room/materials'
import { planOf, type Pens, type Plan } from '../../../src/scene/room/plan'
import type { Shelf } from '../../../src/scene/shelf'
import { hungIn, sizeBeside } from '../../../src/scene/size'
import { eyesFor, standing } from '../../../src/scene/walk'
import { DAY, EVENING } from '../../../src/scene/whiteboard/laminate'
import { PENS } from '../../../src/components/board/still'
import { RAIL } from '../../../src/components/board/stillSeen'
import { made, type Dots } from './dots'

/** What the room is drawn from, by the names that the scene has for it. */
const NAMES = {
  wall: 'plaster board',
  panelling: 'panelling board',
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
  /** How high the one is that the bookcase goes by, if it isn't this one. */
  beside?: number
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
  without?: ('board' | 'pens' | 'sun')[]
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

/** The relief of the plaster comes again after so much, for each `k`. */
export const TILE = 525

/** What everything was made for the last time. */
let arranged: Plan | undefined

/** Hangs the board there without the page, and says how to draw pieces of all that. */
export function hang({ size, board, beside, top, pens, isDark }: Screen) {
  document.documentElement.dataset.appearance = isDark ? 'dark' : 'light'
  renderer.resize(...size)
  shelf.build()
  arranged = undefined
  const [width, height] = board
  const larger = sizeBeside(shelf.room!, beside ?? height)
  const bookcase = hungIn(shelf.room!, larger)
  const spot = { left: 0, top, width, height }
  const held = { spot, zoom: 1, above: RAIL }
  const stands = standing(bookcase, [...size, renderer.eye], held)
  const lie = Object.entries(pens).map(([pen, at]) => [pen, stands.left + at])
  const plan = planOf(bookcase, stands, Object.fromEntries(lie))
  const { foot } = plan.board
  const far = {
    // Behind the wall, and so far down that nothing is under it. The lamp goes by its upper
    // edge and its right one, and the plaster by its foot.
    board: { front: plan.wall - 1000, foot: foot - 200 * TILE * plan.k },
    pens: { blue: -1e5, green: -1e5, black: -1e5 },
  }
  /** Every room that anything is drawn in, as it takes a while to make one. */
  const rooms = new Map<string, Plan>()
  const roomWithout = (gone: string[], isDull?: boolean) => {
    const name = [...gone, isDull].join()
    const room = { ...plan }
    if (gone.includes('board')) room.board = { ...plan.board, ...far.board }
    if (gone.includes('pens')) room.pens = far.pens
    if (!rooms.has(name)) rooms.set(name, room)
    return rooms.get(name)!
  }
  const look: Look = (piece) => {
    const { without = [], isPlain, isDull } = piece
    const room = roomWithout(without, isDull)
    const drawn = () => draw(piece, room, plan)
    const seen = () => (isPlain ? madeOf(PLAIN, drawn) : drawn())
    const inShade = () => (without.includes('sun') ? shady(room, seen) : seen())
    return isDull ? dulled(inShade) : inShade()
  }
  return { look, plan, eye: renderer.eye }
}

/** Draws a piece of the room, at its place in the `usual` one. */
function draw(
  { from, size, dots, tilt = [0, 0], parts, on = 'board', behind = 0 }: Piece,
  room: Plan,
  { board, wall }: Plan,
) {
  const { canvas, stage, eye, painters } = renderer
  if (arranged !== room) for (const painter of painters) painter.arrange(room)
  arranged = room
  canvas.width = Math.round(size[0] * dots)
  canvas.height = Math.round(size[1] * dots)
  // The reader is as far from what that is on as from the page. Of all that they see, only
  // this piece is on the canvas.
  const [aside, low] = tilt.map((n) => n * eye)
  const [x, y] = from.map((n, i) => n + size[i] / 2)
  const front = { board: board.front, wall, pens: board.front + PENS }[on]
  const eyes = [board.left + x - aside, board.top - y + low, front + eye]
  const shift = eyesFor(folded(room, 'board', eyes as Point), eye)
  const screen = {
    ...{ eye, width: size[0], height: size[1] },
    ...{ turned: QUARTER, lens: 1, aside, low },
  }
  const camera = cameraOf(screen, SEES.room)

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
  const frame = { ...screen, camera } as Frame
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
  ...{ plaster: FILES.plaster, damask: FILES.damask, enamel: FILES.enamel },
  walnut: 'rgb(118 76 52 / 0.502)',
}
/** Draws while there is a cloud before the sun. */
function shady<T>(room: Plan, drawn: () => T) {
  const look = lookIn(room)
  const { sun } = look
  look.sun = [0, 0, 0]
  try {
    return drawn()
  } finally {
    look.sun = sun
  }
}

/** Draws for a reader with nothing but walls behind them. */
function dulled<T>(drawn: () => T) {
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
