import { lookOf } from '../../../src/lib/notebooks'
import { dressLibrary, prepareLibrary } from '../../../src/scene/library'
import { planOf } from '../../../src/scene/room/plan'
import { fragment, vertex } from '../../../src/scene/shaders'
import type { Shelf } from '../../../src/scene/shelf'
import { hungIn, shelfMoved, sizeBeside } from '../../../src/scene/size'
import {
  movedFor,
  standing,
  type Standing,
  type View,
} from '../../../src/scene/walk'
import { price, race } from './price'

// The room with nothing written on the board, from any place and in both looks, to work
// on its light. It knows nobody and asks for no login. `view` draws one picture.

const noOne = { books: undefined, hand: undefined, paper: undefined, title: '' }
dressLibrary(lookOf(noOne, { name: 'One' }, [{ name: 'Other' }]))
const library = (await prepareLibrary())!
const { renderer } = library
const { shelf } = library as unknown as { shelf: Shelf }
document.body.append(renderer.canvas)

/** The board as it is on the page at these widths, with some things on it. */
const boardAt = (wide: number, high: number) =>
  wide < 700
    ? { width: 1810, height: 754, above: 131.5, left: -155, top: 36 }
    : {
        width: wide * 1.77,
        height: high * 0.75,
        above: 132,
        left: -665,
        top: 84,
      }

let board: Standing
/** How large the bookcase is beside it. */
let larger = 1
let known = ''
function arrange(width: number, height: number, dark: boolean, long?: number) {
  document.documentElement.dataset.appearance = dark ? 'dark' : 'light'
  const key = [width, height, dark, long].join()
  if (key === known) return
  known = key
  renderer.resize(width, height)
  renderer.canvas.style.width = width + 'px'
  shelf.build()
  while (shelf.prepare());
  const { above, ...spot } = boardAt(width, height)
  if (long) spot.width = long
  larger = sizeBeside(shelf.room!, spot.height)
  const bookcase = hungIn(shelf.room!, larger)
  board = standing(bookcase, [width, height, renderer.eye], spot, above)
  const x = (part: number) => board.left + part * spot.width
  const pens = { blue: x(0.2), green: x(0.55), black: x(0.75) }
  const plan = planOf(bookcase, board, pens)
  shelf.wall.plan = plan
  for (const painter of renderer.painters) painter.arrange(plan)
}

/** From where one looks at it: what is in the middle, and how large a unit is. */
function placeOf(tag: string): number[] {
  const { page, whole, room, left, top, width, height, floor } = board
  const { end, crown, foot } = hungIn(shelf.room!, larger)
  const of = ({ x, y, far }: View) => [x, y, 1 / far]
  const [right, low, middle] = [left + width, top - height, (crown + foot) / 2]
  const [from, to] = [of(room), of(whole)]
  const px = page.x
  const places: Record<string, number[]> = {
    // As the app begins, half of the way to the board, and before all of that.
    shelf: from,
    between: from.map((n, i) => (n + to[i]) / 2),
    board: to,
    rest: of(page),
    all: [
      (right - end) / 2,
      middle - 100,
      renderer.width / (right + end + 600),
    ],
    gap: [(end + left) / 2, (top + low) / 2, 0.8],
    ledge: [px, low + 40, 1],
    corner: [right - 60, low + 60, 1],
    rail: [px, low - 260, 0.7],
    floor: [px, low - 620, 0.6],
    // Each surface all over the screen of a phone.
    wall: [px, top + 500, 1],
    enamel: [left + 700, (top + low) / 2, 1.3],
    panels: [px, floor + 270, 1.55],
  }
  return places[tag] ?? tag.split(':').map(Number)
}

/** `as` is another size for the picture itself, of a room for that screen, and `long` is
 * how long the board is in there. */
function view(
  tag: string,
  {
    width = innerWidth,
    height = innerHeight,
    dark = false,
    as,
    long,
  }: {
    width?: number
    height?: number
    dark?: boolean
    as?: number[]
    long?: number
  } = {},
) {
  arrange(width, height, dark, long)
  if (as) {
    renderer.resize(as[0], as[1])
    known = ''
  }
  const [x, y, size] = placeOf(tag)
  const shift = movedFor({ x, y, far: 1 / size }, board.plane, renderer.eye)
  const { wall } = shelf
  const moved = shelfMoved(shift, renderer.eye, larger)
  wall.at = 0.5
  wall.place = 'between'
  Object.assign(wall, { view: () => moved, size: larger, follow: () => true })
  Object.defineProperty(wall, 'isHung', { value: true, configurable: true })
  shelf.paint(1)
}

/** Shows of the bookcase only the colour that it has by itself, only the light on it, or
 * only what it shines, to compare them with what was measured elsewhere. They are square
 * roots, and of the light of a quarter of it. */
function only(what?: 'colour' | 'light' | 'shine' | 'parts') {
  const all = fragment(false)
  const ends = all.lastIndexOf('result = vec4(grade(c)')
  const shows = {
    colour: 'result = vec4(sqrt(s.base), 1);',
    light:
      'result = vec4(sqrt((ambient + bounced + bulb * direct * mix(.75, 1., ao)) * dim / 4.), 1);',
    parts: 'result = vec4(lit, ao, falloff * .5, 1);',
    shine:
      'result = vec4(sqrt(c - s.base * (ambient + bounced + bulb * direct * mix(.75, 1., ao)) * dim), 1);',
  }
  const own = renderer as unknown as { main: unknown }
  own.main = renderer.stage.program(
    vertex,
    what ? all.slice(0, ends) + shows[what] + '}' : all,
  )
}

/** How long the graphics chip takes for a picture from there, in milliseconds. */
async function cost(tag: string, options = {}, times = 40) {
  view(tag, options)
  const { gl } = renderer.stage
  const dot = new Uint8Array(4)
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot)
  wait()
  const took: number[] = []
  for (let i = 0; i < times; i++) {
    const began = performance.now()
    view(tag, options)
    wait()
    took.push(performance.now() - began)
  }
  return took.sort((a, b) => a - b)[times >> 1]
}

const asked = new URLSearchParams(location.search)
const prices = (tag: string, options = {}) =>
  price(renderer, () => view(tag, options))
const trials = (
  tag: string,
  options: Parameters<typeof view>[1],
  name: string,
  words: Parameters<typeof race>[3],
) => {
  view(tag, options)
  const show = () => view(tag, options)
  return race(renderer, { plan: shelf.wall.plan!, show }, name, words)
}
Object.assign(globalThis, {
  ...{ view, only, cost, prices, trials, shelf, renderer },
})
view(asked.get('place') ?? 'shelf', { dark: asked.has('dark') })
document.body.dataset.ready = ''
