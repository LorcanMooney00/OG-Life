// The whiteboard on its wall, seen from right before any place of that, without the page and
// without a login: ?look=dark, then `see('900:-300:0.6')` or `see('corner-tl')`. The page in
// ../light has the whole room.
import { lookOf } from '../../../src/lib/notebooks'
import {
  cameraOf,
  QUARTER,
  SEES,
  STRAIGHT_AHEAD,
} from '../../../src/scene/eyes'
import type { Point } from '../../../src/scene/geometry'
import { dressLibrary, prepareLibrary } from '../../../src/scene/library'
import type { Frame } from '../../../src/scene/stage'
import { folded } from '../../../src/scene/room/fold'
import { planOf } from '../../../src/scene/room/plan'
import type { Shelf } from '../../../src/scene/shelf'
import { hungIn, shelfMoved, sizeBeside } from '../../../src/scene/size'
import { eyesFor, standing } from '../../../src/scene/walk'

const asked = new URLSearchParams(location.search)
document.documentElement.dataset.appearance = asked.get('look') ?? 'light'
const isSmall = innerWidth < 700
/** The board on the page, as large as in the app with a few things on it. */
const spot = isSmall
  ? { left: 195 - 905, top: 120, width: 1810, height: 765 }
  : { left: 37, top: 83, width: 2262, height: 592 }

const noOne = { books: undefined, hand: undefined, paper: undefined, title: '' }
dressLibrary(lookOf(noOne, { name: 'One' }, [{ name: 'Other' }]))
const library = await prepareLibrary()
if (!library) throw new Error('Nothing to draw with')
const { renderer } = library
const { shelf } = library as unknown as { shelf: Shelf }
document.body.append(renderer.canvas)
renderer.resize(innerWidth, innerHeight)
shelf.build()
while (shelf.prepare());
const { eye, width, height } = renderer
const larger = sizeBeside(shelf.room!, spot.height)
const bookcase = hungIn(shelf.room!, larger)
const board = standing(bookcase, [width, height, eye], {
  ...{ spot, zoom: 1, above: 132 },
})
const pens = { blue: 0.12, green: 0.5, black: 0.7 }
const plan = planOf(
  bookcase,
  board,
  Object.fromEntries(
    Object.entries(pens).map(([name, n]) => [
      name,
      board.left + n * board.width,
    ]),
  ),
)
const arrange = () => {
  for (const painter of renderer.painters) painter.arrange(plan)
}
arrange()

/** What one looks at there, and how large everything is then. */
function placeOf(tag: string): number[] {
  const { left, top, page, corner: end } = board
  const [right, low] = [left + board.width, top - board.height]
  const middle = [(left + right) / 2, (top + low) / 2]
  const fits = Math.min(width / board.width, height / board.height)
  const places: Record<string, number[]> = {
    board: [...middle, 0.9 * fits],
    rest: [page.x, page.y, 1 / page.far],
    'corner-tl': [left + 60, top - 60, 1],
    'corner-tr': [right - 60, top - 60, 1],
    'corner-bl': [left + 60, low + 60, 1],
    'corner-br': [right - 60, low + 60, 1],
    ledge: [page.x, low + 40, 1],
    gap: [(end + left) / 2, middle[1], 0.8],
  }
  if (places[tag]) return places[tag]
  // From a corner of the board on, such as `tl:20:-10:5`, or anywhere, as `900:-300:0.6`.
  const [first, ...rest] = tag.split(':')
  if (!/^[tb][lr]$/.test(first)) return [first, ...rest].map(Number)
  const [x, y, size] = rest.map(Number)
  const from = [first[1] === 'l' ? left : right, first[0] === 't' ? top : low]
  return [from[0] + x, from[1] + y, size]
}

/** How the room is moved for that. */
let shift: Point = [0, 0, 0]
const { wall } = shelf
wall.plan = plan
wall.at = 0.5
wall.place = 'between'
const view = () => shelfMoved(shift, eye, larger)
Object.assign(wall, { view, size: larger, follow: () => true })
Object.defineProperty(wall, 'isHung', { value: true })
/** Somebody who looks at the wall with the board, straight ahead. */
const aim = { ...STRAIGHT_AHEAD, turned: QUARTER }
Object.assign(renderer, aim)
function see(where: string) {
  const [x, y, size] = placeOf(where)
  const eyes = folded(plan, 'board', [x, y, board.plane + eye / size])
  shift = eyesFor(eyes, eye)
  shelf.paint(1)
}

/** How long one part takes for a picture, in milliseconds, without wiping the last one.
 * With a name, only the solid that is called that is drawn. It is the best of many, as
 * others work on this machine, too. */
function cost(which: number, name?: string, times = 30) {
  const { stage } = renderer
  const { gl } = stage
  const dot = new Uint8Array(4)
  const once = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot)
  const screen = { ...aim, eye, width, height }
  const camera = cameraOf(screen, SEES.room)
  const frame = { ...screen, camera } as Frame
  const part = renderer.painters[which]
  const all = stage.shapes
  if (name)
    stage.shapes = (items, program) => {
      if (items[0].solid === renderer.saved(name))
        all.call(stage, items, program)
    }
  gl.viewport(0, 0, renderer.canvas.width, renderer.canvas.height)
  const run = (isWiped = false) => {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    if (!isWiped) part.draw(frame, shift)
  }
  const best = (isWiped: boolean) => {
    let least = Infinity
    for (let round = 0; round < 12; round++) {
      once()
      const began = performance.now()
      for (let i = 0; i < times; i++) run(isWiped)
      once()
      least = Math.min(least, (performance.now() - began) / times)
    }
    return least
  }
  const took = best(false) - best(true)
  stage.shapes = all
  return took
}
/** How long each part takes to find its place again, in milliseconds. */
const arranging = () =>
  renderer.painters.map((painter) => {
    const each = Array.from({ length: 20 }, () => {
      const began = performance.now()
      painter.arrange(plan)
      return performance.now() - began
    })
    return Math.min(...each)
  })

see(asked.get('see') ?? 'rest')
Object.assign(globalThis, { see, cost, arranging, plan, board, renderer })
document.body.dataset.ready = ''
