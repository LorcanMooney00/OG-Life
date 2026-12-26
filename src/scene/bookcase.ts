import { bindings } from '../lib/bindings'
import { backMesh, coverMesh, pagesMesh, spineMesh, type Volume } from './book'
import { aroundOf, type Around } from './around'
import { Mesh, type Point } from './geometry'
import { deskMesh } from './light/noise'
import { nestle } from './light/occlusion'
import type { Renderer } from './renderer'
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
  const sum = thick.reduce((a, b) => a + b)
  const spaces = thick.length - 1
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
  /** The middle of each spine, and how far forward it stands. */
  books: { x: number; z: number }[]
  /** Where the vase stands, if there is room for one. */
  vase?: Point
} & Around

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
  const total = x - gap
  for (const book of books) book.x -= total / 2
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
  const room = { k, stout, gap, deck, top, books, vase, ...around }

  const back = -300 * k
  const front = 40 * k
  const half = across + width * 1.1 + 200
  const low = -height * 0.64 - lowest.look - 150 * k
  const grain = 760 * k
  const frame = new Mesh()
    .box([-half, deck - 36 * k, back], [half, deck, front], 3 * k, grain, 0.13)
    .box([-half, top, back], [half, top + 40 * k, front], 3 * k, grain, 0.57)
    .box(
      [-half, top + 40 * k, back],
      [half, height, front - 16 * k],
      3 * k,
      grain,
      0.31,
    )
    .box([-half, low - 90 * k, back], [half, low, front], 3 * k, grain, 0.71)
  rows
    .slice(1)
    .forEach(({ y }, i) =>
      frame.box(
        [-half, y - 36 * k, back],
        [half, y, front],
        3 * k,
        grain,
        0.44 - i * 0.25,
      ),
    )
  for (const way of [-1, 1])
    frame.box(
      [way * bay - 19 * k, low, back],
      [way * bay + 19 * k, top, front - 6 * k],
      3 * k,
      grain,
      way * 0.23,
    )

  const wall = new Mesh()
  const plank = 118 * k
  const count = Math.ceil(half / plank)
  for (let i = -count; i < count; i++)
    wall.box(
      [i * plank + 0.8 * k, low, back - 12 * k],
      [(i + 1) * plank - 0.8 * k, top, back],
      2.4 * k,
      grain * 0.8,
      i * 0.538,
    )

  // A bookend on each side, with a foot where the screen has room for one.
  const brass = new Mesh()
  for (const side of [-1, 1]) {
    const at = side * (total / 2 + 9 * k)
    brass.box(
      [at - 3.5 * k, deck, -150 * k],
      [at + 3.5 * k, deck + 178 * k, -8 * k],
      2 * k,
      grain,
    )
    const foot = [at, at + side * 62 * k].sort((a, b) => a - b)
    if (width > 700)
      brass.box(
        [foot[0], deck, -150 * k],
        [foot[1], deck + 6 * k, -8 * k],
        2 * k,
        grain,
      )
  }

  const pot = new Mesh()
  if (vase) pot.lathe(potOutline(k), ...vase, 72)
  const wider = 1 + further / renderer.eye
  const view = [
    width * 0.6 * wider + across,
    height * 0.64 * wider + lowest.look,
  ]
  nestle({ frame, wall, brass, pot }, room, view, footprints(room))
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
  return room
}
