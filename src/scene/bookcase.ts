import { bindings } from '../lib/bindings'
import { backMesh, coverMesh, pagesMesh, spineMesh, type Volume } from './book'
import { aroundOf, type Around } from './around'
import { blocksOf } from './bookcase/blocks'
import {
  boardsOf,
  dimAtWall,
  LID,
  planksOf,
  thinPlanksOf,
} from './bookcase/boards'
import { bookends } from './bookcase/bookends'
import { DOWN } from './bookcase/brackets'
import { crownOf } from './bookcase/crown'
import { POST, type Case } from './bookcase/joinery'
import { Mesh, type Point } from './geometry'
import type { Block } from './light/crowd'
import { nestle, shadePot, type Making } from './light/nestle'
import { deskMesh } from './light/noise'
import type { Renderer } from './renderer'
import { JAR } from './things/jar'
import type { Place } from './things/thing'
import { footprints } from './things/things'

type Scale = {
  /** How many times larger things are here than the sizes in the code. */
  k: number
  /** The same for how thick the books are. */
  stout: number
  /** From one book to the next. */
  gap: number
}

/** Any thinner than this, and a title is too small to read. */
const THINNEST = 0.64
/** Each book and the space beside it, so that a thumb can pick one. */
const THUMB = 38.5

/** How large to draw the shelf, so that the whole row of books fits. */
export function scaleOf(width: number, height: number): Scale {
  const k = Math.min(width / 372, height / 800)
  const thick = bindings.map((b) => b.thick)
  const sum = thick.reduce((a, b) => a + b, JAR.wide)
  const spaces = thick.length
  const close = 3.5 * k
  const stout = Math.min(
    Math.max(k, THINNEST),
    (width - 52 * k - close * spaces) / sum,
  )
  // Short screens draw thin books, so leave room to tap between them.
  const spare = (width - 40 * k - sum * stout) / spaces
  const apart = Math.min(THUMB - Math.min(...thick) * stout, spare)
  return { k, stout, gap: Math.max(close, apart) }
}

/** Where everything stands in the bookcase, at one size of screen. */
export type Room = Scale & {
  /** The height of the shelf the books stand on, and of the board above. */
  deck: number
  top: number
  /** Its right end, its own top, the wall behind it, and its lower edge.
   * None of them are in sight from the shelves, but on the way to the board. To the
   * left it goes just as far. */
  end: number
  cap: number
  rear: number
  foot: number
  /** The same for all of it, with what stands out at its top and under it: how far it
   * goes to either side, and from where to where. */
  wide: number
  crown: number
  under: number
  /** What the parts are made for that belong to that. */
  body: Case
  /** Makes the boards and what is behind them once more, with the shade in all of the
   * corners that one sees from further away. */
  whole: Record<'boards' | 'planks', () => Making>
  /** The middle of each spine, and how far forward it stands. */
  books: { x: number; z: number }[]
  /** The jar with the pens for the board, at the end of the row. */
  jar: Place
  /** Where the vase stands, if there is room for one. */
  vase?: Point
} & Around

/** How far back the middle of the jar is. */
const JAR_BACK = -42

/** Where the cornice is, in screens over the middle of the books. */
const CAP = 0.7
/** The shape of a shut book standing on the shelf. */
export function shelved(
  thick: number,
  tall: number,
  wide = tall * 0.68,
): Volume {
  const board = 0.007 * tall
  const lip = 0.01 * tall
  return {
    width: wide,
    height: tall - 2 * lip,
    thick: thick - 2 * board,
    board,
    lip,
    open: 0,
    near: 1,
  }
}

/** The side of the pot, from its foot to its mouth, as radius and height. */
function potOutline(k: number) {
  return (
    [
      [0, 0],
      [38, 0],
      [43, 4],
      [58, 34],
      [66, 68],
      [64, 100],
      [50, 130],
      [31, 150],
      [24, 162],
      [23, 178],
      [29, 190],
      [31, 193],
      [28, 195],
      [21, 184],
      [19, 160],
      [0, 150],
    ] as [number, number][]
  ).flatMap(([r, h], i, all) => {
    // Round off the corners between the measured points.
    const [r0, h0] = all[Math.max(0, i - 1)]
    const [r2, h2] = all[Math.min(all.length - 1, i + 1)]
    const [r3, h3] = all[Math.min(all.length - 1, i + 2)]
    return [0, 0.25, 0.5, 0.75].map((t): [number, number] => {
      const curve = (a: number, b: number, c: number, d: number) =>
        b +
        0.5 *
          t *
          (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
      return [Math.max(0, curve(r0, r, r2, r3)) * k, curve(h0, h, h2, h3) * k]
    })
  })
}

/** The bookcase never moves on its own, so it is only built once per size. */
export function buildBookcase(renderer: Renderer): Room {
  const { width, height } = renderer
  const { k, stout, gap } = scaleOf(width, height)
  const deck = -height * 0.215
  const top = deck + 498 * k
  let x = 0
  const books = bindings.map(({ thick, out }) => {
    const spot = { x: x + (thick * stout) / 2, z: out * k }
    x += thick * stout + gap
    return spot
  })
  const total = x + JAR.wide * stout
  for (const book of books) book.x -= total / 2
  const jar: Place = {
    at: [(total - JAR.wide * stout) / 2, deck, JAR_BACK * k],
    larger: stout / k,
  }
  // Wide enough for the pot, too, where the whole of it is in the picture.
  const potted = width / 2 > total / 2 + 226 * k
  const post = Math.max(430 * k, total / 2 + 258 * k)
  const size = [width, height, renderer.eye]
  const around = aroundOf(size, { k, deck }, potted ? post : undefined)
  const { side, half: slim, across, back: further, rows } = around
  const [, , lowest] = rows
  // Far enough out to keep its shadow off the picture beside it.
  const bay = potted ? post : Math.max(post, side + slim + 130 * k)
  const vase: Point | undefined = potted
    ? [total / 2 + 158 * k, deck, -110 * k]
    : undefined
  const back = -300 * k
  const front = 40 * k
  const half = across + width * 1.1 + 200
  const low = -height * 0.64 - lowest.look - 150 * k
  // It hangs on the wall, over the rail, with its lower edge as high as the board's.
  const foot = low - 90 * k
  // The last upright, unless what it hides could be seen beside a picture. The
  // shelves give a little when they are pulled further than they go.
  const seen =
    across * 1.09 +
    ((width / 2) * (renderer.eye + further - back)) / renderer.eye
  const end = Math.max(bay + (POST / 2) * k, seen + (POST + 4) * k)
  const cap = Math.max(height * CAP, top + 90 * k)
  // Shelves go into the last upright, and what lies on it ends flush with it.
  const last = end - (POST / 2) * k
  // What is seen of the board over the books from the shelves, at the most, also by a
  // reader who pulls.
  const seenUp =
    ((height / 2) * (renderer.eye + further - 24 * k)) / renderer.eye +
    rows[1].look * 0.09
  const ends = total / 2 + 9 * k
  const body: Case = {
    books: ends / k,
    ...{ end: end / k, rear: back / k, top: top / k },
    brow: seenUp / k + 4,
    ...{ under: rows[2].y / k - 36, low: low / k, foot: foot / k },
    posts: last - bay > 1 ? [-bay / k, bay / k] : [],
    shelves: rows.map(({ y }) => y / k),
  }
  const { crown, reach } = crownOf(body)
  const edges = {
    end,
    cap: cap + 34 * k,
    rear: back,
    foot,
    wide: end + reach * k,
    crown: crown * k,
    under: foot - DOWN * k,
  }
  const places = {
    k,
    stout,
    gap,
    deck,
    top,
    books,
    jar,
    vase,
    ...edges,
    ...around,
  }
  const lid = (crown - 46) * k
  const sizes = {
    ...{ k, end, last, bay, back, front, rows },
    ...{ deck, top, cap, low, foot, lid },
  }
  const frame = boardsOf(sizes)
  const wall = planksOf(sizes, half)

  const brass = bookends(k, ends, deck, width > 700)
  const pot = new Mesh()
  if (vase) pot.lathe(potOutline(k), ...vase, 72)
  const wider = 1 + further / renderer.eye
  const view = [
    width * 0.6 * wider + across,
    height * 0.64 * wider + lowest.look,
  ]
  // The shade is that of a plain cornice, which is as good as this one from the shelves.
  const boards = frame.boxes.map((box, i): Block => {
    const { from, to } = box
    if (i !== LID) return { from, to }
    const [low, high] = [cap, cap + 34 * k]
    return { from: [from[0], low, back], to: [to[0], high, to[2]] }
  })
  const shelves = { frame, wall, brass, things: footprints(places) }
  const shade = nestle(places, { ...shelves, boards, view })
  for (const step of [...shade.wall, ...shade.frame, ...shade.brass]) step()
  if (vase) shadePot(pot, vase, k)
  for (const [name, mesh] of Object.entries({ frame, wall, brass, pot }))
    renderer.solid(name, mesh)

  renderer.solid('card', new Mesh().sheet(-82 * k, -32 * k, 82 * k, 32 * k, 0))
  bindings.forEach(({ thick, tall }, i) => {
    const volume = shelved(thick * stout, tall * k)
    renderer.solid('spine' + i, spineMesh(volume))
    renderer.solid('cover' + i, coverMesh(volume))
    renderer.solid('back' + i, backMesh(volume))
    renderer.solid('pages' + i, pagesMesh(volume))
  })
  const far = Math.max(width, height) * 3
  renderer.solid('desk', deskMesh(far, Math.max(720, height)))
  // From further away none of it is out of sight but what is behind the frieze and the
  // drawers, and all of the parts take their share of the light. Around the books, which
  // the first boards are for, it has to look the same as from up close.
  const all = [
    ...frame.boxes.flatMap(({ from, to }, i): Block[] =>
      i === LID ? [] : [{ from, to, near: i < LID }],
    ),
    ...blocksOf(k, body),
  ]
  const { brow, under } = body
  const whole: Room['whole'] = {
    boards: () => {
      const mesh = boardsOf({ ...sizes, cap: (brow + 40) * k })
      const around = { ...shelves, frame: mesh, boards: all }
      const { frame: steps } = nestle(places, around)
      return { mesh, steps: [...steps, () => dimAtWall(mesh, sizes)] }
    },
    planks: () => {
      const mesh = thinPlanksOf({ ...sizes, low: (under + 20) * k }, half)
      const around = { ...shelves, wall: mesh, boards: all }
      return { mesh, steps: nestle(places, around).wall }
    },
  }
  return { ...places, body, whole }
}
