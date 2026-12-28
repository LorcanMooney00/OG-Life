import type { BoardPage, Stand } from './boardPage'
import { buildBookcase } from './bookcase'
import { seenAt, STRAIGHT_AHEAD } from './eyes'
import type { Point } from './geometry'
import type { Renderer } from './renderer'
import { folded } from './room/fold'
import type { Plan } from './room/plan'
import { viewFrom } from './view'
import { Wall } from './wall'

/** How long a picture is there, in milliseconds. */
export const FRAME = 1000 / 60

/** The screens of the household, and a board as each of them has it. */
export const SCREENS = {
  phone: { size: [393, 852], board: [1633, 697], from: [-620, 64] },
  laptop: { size: [1470, 830], board: [1658, 631], from: [-94, 90] },
} as const
export type On = keyof typeof SCREENS

/** Something on the screen, in pixels: where its corners are, row by row. */
export type Corners = (readonly [left: number, top: number])[]
const cornersOf = (width: number, height: number) =>
  [0, height].flatMap((y) => [0, width].map((x) => [x, y] as const))
/** Where a transform takes a spot of the page, and how far before the reader that is. */
export function takenBy(moves: string, x: number, y: number) {
  const [, inside = '1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1'] =
    /\((.*)\)/.exec(moves) ?? []
  const n = inside.split(',').map(Number)
  const [across, down, far] = [0, 1, 3].map(
    (i) => x * n[i] + y * n[i + 4] + n[i + 12],
  )
  return { across: across / far, down: down / far, far }
}
/** How far anything of it is from there at the most. */
export const apart = (a: Corners, b: Corners) =>
  Math.max(...a.map(([x, y], i) => Math.hypot(b[i][0] - x, b[i][1] - y)))

/**
 * The wall with a board on it, whose page is as good as that of a browser here. The reader
 * has the board that many times as large, around the middle of the screen, or moved that
 * far from there.
 */
export function hangBoard(on: On, zoom = 1, moved: readonly number[] = [0, 0]) {
  const { size, board, from } = SCREENS[on]
  const [width, height] = size
  const eye = 2.3 * Math.max(height, width * 0.62)
  const plans: Plan[] = []
  const renderer = {
    ...{ width, height, eye, ...STRAIGHT_AHEAD },
    solid: () => {},
    arrange: (plan: Plan) => plans.push(plan),
  } as unknown as Renderer
  const room = buildBookcase(renderer)
  const [left, top] = from.map((n, i) => {
    const middle = zoom < 0.6 ? n + board[i] / 2 : size[i] / 2
    return size[i] / 2 + zoom * (n - middle) + moved[i]
  })
  const stand: Stand = {
    spot: { left, top, width: board[0], height: board[1] },
    ...{ zoom, scale: 1, middle: height / 2, pens: { blue: 300 }, above: 132 },
  }
  const stage = { dataset: {} as DOMStringMap }
  const writing = { style: { transform: '' } }
  const page = {
    ...{ stage, writing },
    stand: () => structuredClone(stand),
    halt: () => {},
    follow: () => () => {},
  } as unknown as BoardPage
  const wall = new Wall(renderer)
  wall.furnish(room)
  const gazed: Point = viewFrom(room, [0, 0])

  /** Where a part of the page is in a picture, `lower` than usual by so much of it. It is
   * moved with all that is written there. */
  function look(lower = 0, high = stand.spot.height) {
    const isSeen = wall.follow(wall.view(gazed))
    const { spot, zoom } = stand
    /** Whether all of it is before the reader, and none behind them. */
    let isAhead = true
    const written = cornersOf(spot.width, high).map(([x, y]) => {
      const { transform } = writing.style
      const { across, down, far } = takenBy(transform, x, y + lower)
      isAhead &&= far > 0
      return [spot.left + zoom * across, spot.top + zoom * down] as const
    })
    return { written, isAhead, isSeen, drawn: stage.dataset.drawn }
  }
  /** Where something of the room is on the screen. */
  function onScreen(spots: Point[]): Corners {
    const { shift } = wall.around(wall.view(gazed))!
    return spots.map((spot) => {
      const at = spot.map((n, i) => n + shift[i]) as Point
      const { left, top } = seenAt(renderer, at)
      return [left, top]
    })
  }
  /** Where the board is drawn. */
  function drawn() {
    const plan = plans.at(-1)!
    const { left, right, top, foot, front } = plan.board
    const corners = [top, foot].flatMap((y) =>
      [left, right].map((x) => folded(plan, 'board', [x, y, front])),
    )
    return onScreen(corners)
  }
  /** Where the page has it, for a reader who has stepped back like that. */
  function had(): Corners {
    const { middle, scale, spot, zoom } = stand
    return cornersOf(spot.width, spot.height).map(([x, y]) => [
      width / 2 + scale * (spot.left + zoom * x - width / 2),
      middle + scale * (spot.top + zoom * y - middle),
    ])
  }
  /** Shows the next picture, and says whether anything still moves. */
  function next() {
    const isMoving = wall.step(FRAME)
    look()
    return isMoving
  }
  return {
    ...{ drawn, gazed, had, look, next, onScreen, page, plans },
    ...{ renderer, room, stand, stage, wall, writing },
  }
}
