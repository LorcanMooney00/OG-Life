import { lookOf } from '../../../src/lib/notebooks'
import type { Point } from '../../../src/scene/geometry'
import { dressLibrary, prepareLibrary } from '../../../src/scene/library'
import { planOf } from '../../../src/scene/room/plan'
import { fragment, vertex } from '../../../src/scene/shaders'
import type { Shelf } from '../../../src/scene/shelf'
import { standing, type Standing } from '../../../src/scene/walk'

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
let known = ''
function arrange(width: number, height: number, dark: boolean) {
  document.documentElement.dataset.appearance = dark ? 'dark' : 'light'
  const key = [width, height, dark].join()
  if (key === known) return
  known = key
  renderer.resize(width, height)
  renderer.canvas.style.width = width + 'px'
  shelf.build()
  while (shelf.prepare());
  const room = shelf.room!
  const { above, ...spot } = boardAt(width, height)
  board = standing(room, [width, height, renderer.eye], spot, above)
  const x = (part: number) => board.left + part * spot.width
  const pens = { blue: x(0.2), green: x(0.55), black: x(0.75) }
  const plan = planOf(room, board, room.rear, pens)
  shelf.wall.plan = plan
  for (const painter of renderer.painters) painter.arrange(plan)
}

/** The places of kit-room/look.mjs, or a spot on the wall and how large it is. */
function placeOf(tag: string): Point {
  const { page, whole, near, shelf: all, left, top, width, height } = board
  const { end, cap, foot, middle, small } = all
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const [right, low] = [left + width, top - height]
  const [px, py] = page
  const places: Record<string, Point> = {
    shelf: [0, middle, small],
    half: [0, middle * 0.6, mix(1, small, 0.7)],
    between: [
      mix(0, whole[0], 0.5),
      mix(middle, whole[1], 0.5),
      Math.sqrt(small * near),
    ],
    board: [whole[0], whole[1], near],
    all: [(right - end) / 2, middle - 100, small * 0.62],
    // As in room-look/room-day.png, for 390 x 844.
    room: [1051, -818, 1500 / 4260],
    top: [0, cap, 0.5],
    foot: [0, foot, 0.5],
    left: [-end, middle, 0.5],
    right: [end, middle, 0.5],
    rest: [px, py, 1],
    'corner-tl': [left + 60, top - 60, 1],
    'corner-tr': [right - 60, top - 60, 1],
    'corner-bl': [left + 60, low + 60, 1],
    'corner-br': [right - 60, low + 60, 1],
    ledge: [px, low + 40, 1],
    gap: [(end + left) / 2, (top + low) / 2, 0.8],
    rail: [px, low - 260, 0.7],
    floor: [px, low - 620, 0.6],
    wall: [px, top + 500, 1],
  }
  return places[tag] ?? (tag.split(':').map(Number) as Point)
}

/** `as` is another size for the picture itself, of a room for that screen. */
function view(
  tag: string,
  {
    width = innerWidth,
    height = innerHeight,
    dark = false,
    as,
  }: { width?: number; height?: number; dark?: boolean; as?: number[] } = {},
) {
  arrange(width, height, dark)
  if (as) {
    renderer.resize(as[0], as[1])
    known = ''
  }
  const [x, y, size] = placeOf(tag)
  const { eye } = renderer
  const shift: Point = [-x, -y, eye - board.plane - eye / size]
  const { wall } = shelf
  wall.at = 0.5
  Object.assign(wall, { shift: () => shift, follow: () => true })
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
Object.assign(globalThis, { view, only, cost, shelf, renderer })
view(asked.get('place') ?? 'shelf', { dark: asked.has('dark') })
document.body.dataset.ready = ''
