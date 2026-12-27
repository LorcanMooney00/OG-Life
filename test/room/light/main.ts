import { lookOf } from '../../../src/lib/notebooks'
import { QUARTER, STRAIGHT_AHEAD } from '../../../src/scene/eyes'
import type { Point } from '../../../src/scene/geometry'
import { dressLibrary, prepareLibrary } from '../../../src/scene/library'
import { planOf } from '../../../src/scene/room/plan'
import { fragment, vertex } from '../../../src/scene/shaders'
import type { Shelf } from '../../../src/scene/shelf'
import {
  hungIn,
  roomMoved,
  shelfMoved,
  sizeBeside,
} from '../../../src/scene/size'
import { viewFrom } from '../../../src/scene/view'
import {
  atBoard,
  atShelf,
  eyesFor,
  standing,
  walk,
  type Held,
  type Pose,
} from '../../../src/scene/walk'
import { price, race } from './price'
import { shimmer } from './shimmer'

// The room with nothing written on the board, from any place and in both looks, to work
// on its light. It knows nobody and asks for no login. `view` draws one picture.

const noOne = { books: undefined, hand: undefined, paper: undefined, title: '' }
dressLibrary(lookOf(noOne, { name: 'One' }, [{ name: 'Other' }]))
const library = (await prepareLibrary())!
const { renderer } = library
const { shelf } = library as unknown as { shelf: Shelf }
document.body.append(renderer.canvas)

type Options = {
  width?: number
  height?: number
  dark?: boolean
  /** Another size for the picture itself, of a room for that screen. */
  as?: number[]
  /** How far all of it is moved, across and down, in pixels. */
  nudge?: [number, number]
  /** How long and how high the board is in there. */
  long?: number
  high?: number
}

/** The board as it is on the page at these widths, with some things on it. */
const boardAt = (wide: number, { long, high }: Options) =>
  wide < 700
    ? { width: long ?? 1633, height: high ?? 900, left: -620, top: 64 }
    : { width: long ?? 1658, height: high ?? 860, left: -94, top: 90 }

/** How large the bookcase is beside it. */
let larger = 1
let held: Held
let board: ReturnType<typeof standing>
let known = ''
function arrange(width: number, height: number, options: Options) {
  const { dark = false } = options
  document.documentElement.dataset.appearance = dark ? 'dark' : 'light'
  const key = [width, height, dark, options.long, options.high].join()
  if (key === known) return
  known = key
  renderer.resize(width, height)
  renderer.canvas.style.width = width + 'px'
  shelf.build()
  while (shelf.prepare());
  const spot = boardAt(width, options)
  held = { spot, zoom: 1, above: 132 }
  larger = sizeBeside(shelf.room!, spot.height)
  hold(1)
  const x = (part: number) => board.left + part * spot.width
  const pens = { blue: x(0.2), green: x(0.55), black: x(0.75) }
  const plan = planOf(hungIn(shelf.room!, larger), board, pens)
  shelf.wall.plan = plan
  for (const painter of renderer.painters) painter.arrange(plan)
}
/** Has the board so many times as large as usual, in the middle of the screen. */
function hold(zoom: number) {
  const { width, height, eye } = renderer
  const { spot } = held
  const there =
    zoom === 1
      ? spot
      : {
          ...spot,
          left: (width - spot.width * zoom) / 2,
          top: height * (width < 700 ? 0.42 : 0.45) - (spot.height * zoom) / 2,
        }
  board = standing(hungIn(shelf.room!, larger), [width, height, eye], {
    ...{ ...held, zoom, spot: there },
  })
}

/** From where one looks, and how: in front of the board as large as usual (`rest`), or so
 * many times as large (`small:0.4`), so far on the way from the shelves to that
 * (`turn:0.5`), in front of the shelves, so many times as large (`shelf:0.5`), or from
 * anywhere (`look:x:y:z:turned:lens`), across from the corner, up from the floor and out from
 * the wall for a `k` of 1, with the turn in degrees. */
function poseOf(tag: string): Pose {
  const { width, height, eye } = renderer
  const screen = [width, height, eye]
  const [name, ...rest] = tag.split(':')
  const [a = 1, b = 0, c = 0, d = 0, lens = 1] = rest.map(Number)
  hold(name === 'small' ? a : 1)
  const page = atBoard(board, board.page, screen)
  shelf.gaze.rest()
  if (name === 'shelf') {
    const { crown, foot } = shelf.room!
    // The smaller it is, the more of the bookcase is in the middle of the screen.
    const middle = Math.min(1, 2 * (1 - a)) * ((crown + foot) / 2)
    shelf.hold({ x: 0, y: middle, far: 1 / a })
    const pose = atShelf(shelf.seen(), renderer, shelf.wall.plan)
    const moved = roomMoved(eyesFor(pose.at, eye), eye, larger)
    return { ...pose, at: eyesFor(moved, eye) }
  }
  if (name === 'rest' || name === 'small') return page
  if (name === 'look') {
    const { corner, floor, wall, k } = board
    return {
      at: [corner + a * k, floor + b * k, wall + c * k],
      ...{ ...STRAIGHT_AHEAD, turned: (d / 90) * QUARTER, lens },
    }
  }
  const from: Pose = {
    ...STRAIGHT_AHEAD,
    at: eyesFor(roomMoved(viewFrom(shelf.room!, [0, 0]), eye, larger), eye),
  }
  return walk({ ...board, page }, from, name === 'turn' ? a : 0)
}

function view(tag: string, options: Options = {}) {
  const { width = innerWidth, height = innerHeight, as } = options
  const [across, down] = options.nudge ?? [0, 0]
  arrange(width, height, options)
  const { at, turned, lens, aside, low } = poseOf(tag)
  if (as) {
    renderer.resize(as[0], as[1])
    known = ''
  }
  const { wall } = shelf
  const { eye } = renderer
  const moved = shelfMoved(eyesFor(at as Point, eye), eye, larger)
  const isShelf = tag.startsWith('shelf')
  wall.at = isShelf
    ? 0
    : Math.max(0.01, tag.startsWith('turn') ? +tag.split(':')[1] : 1)
  wall.place = isShelf ? 'books' : 'between'
  Object.assign(renderer, {
    ...{ turned, lens },
    ...{ aside: aside + across, low: low + down },
  })
  Object.assign(wall, { view: () => moved, follow: () => true })
  Object.defineProperty(wall, 'size', { value: larger, configurable: true })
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

/** Where the picture from there would shimmer. */
function shimmers(tag: string, options: Options = {}) {
  view(tag, options)
  const { canvas, width } = renderer
  const dots = canvas.width / width
  return shimmer(canvas, (across, down) =>
    view(tag, { ...options, nudge: [across / dots, down / dots] }),
  )
}

const asked = new URLSearchParams(location.search)
const prices = (tag: string, options = {}) =>
  price(renderer, () => view(tag, options))
const trials = (
  tag: string,
  options: Options,
  name: string,
  words: Parameters<typeof race>[3],
) => {
  view(tag, options)
  const show = () => view(tag, options)
  return race(renderer, { plan: shelf.wall.plan!, show }, name, words)
}
Object.assign(globalThis, {
  ...{ view, only, cost, prices, trials, shimmers, shelf, renderer },
})
view(asked.get('place') ?? 'turn:0.5', { dark: asked.has('dark') })
document.body.dataset.ready = ''
