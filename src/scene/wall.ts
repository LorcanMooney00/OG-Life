import { QUARTER, rayOf } from './eyes'
import type { Point } from './geometry'
import { Hanging } from './hanging'
import { onWall } from './onWall'
import { HALF_TURNED } from './overall'
import { seesFrom } from './renderer'
import { flat, folded, type Side } from './room/fold'
import type { Plan } from './room/plan'
import { isInSight, isOn, isOnBox } from './sight'
import { hungIn, roomMoved } from './size'
import { eyesFor, type Held } from './walk'

/** Whoever looks into the corner is turned no further from the middle of it than this, also
 * once they look to one side by hand. */
const INTO_CORNER = QUARTER / 3

/** The writing is there for a board that is closer to the edge of the picture than this part
 * of a screen. */
const NEAR = 0.5
/** So far up all of it is over the edge of a screen that is so high. */
const outOfSight = ({ spot, zoom }: Held, height: number) =>
  Math.ceil(spot.height + height / zoom)

/**
 * What the reader sees of both walls from where they are, and what of that is under a finger.
 * The scene draws the board, and its page, which is the writing on it, goes along for as long
 * as it is open.
 */
export class Wall extends Hanging {
  /** How the room around the bookcase is moved when that is moved like this, for whoever has
   * any of the room in sight. And how far they have to see for all of it to be there. */
  around(moved: Point) {
    const { plan, renderer, room, size } = this
    if (!plan || !room) return
    this.make()
    const { eye } = renderer
    const shift = roomMoved(moved, eye, size)
    const [x, , z] = eyesFor(moved, eye)
    // To the far end of the bookcase.
    const far = Math.hypot(Math.abs(x) + room.wide, z - room.rear)
    return { shift, until: seesFrom(far / eye) }
  }

  /** Which wall that spot is on, for whoever looks into the corner between both. From there
   * all of a wall counts as what hangs on it, as that is small under a finger. */
  private wallAt(shift: Point, spot: [number, number]): Side | undefined {
    const { plan, renderer } = this
    const { eye, turned } = renderer
    if (!plan || Math.abs(turned - HALF_TURNED) > INTO_CORNER) return
    const [x, , z] = eyesFor(shift, eye)
    const [across, , back] = rayOf(renderer, spot)
    const board = across > 0 ? (plan.corner - x) / across : Infinity
    const books = back < 0 ? (plan.wall - z) / back : Infinity
    return board < books ? 'board' : 'books'
  }

  /** Whether that spot of the screen is on the bookcase, for whoever sees it beside the
   * board and has it moved like that. */
  isOnBookcase(moved: Point, spot: [number, number]) {
    const { place, renderer, room, size } = this
    if (!room || place === 'books') return false
    const around = this.around(moved)
    if (!around) return false
    if (this.wallAt(around.shift, spot) === 'books') return true
    return isOn(renderer, hungIn(room, size), around.shift, spot)
  }

  /** The board, as a box that goes from one of its corners to another. */
  private box({ board, wall, corner }: Plan): [Point, Point] {
    const at = (across: number, up: number, back: number) =>
      folded({ corner, wall }, 'board', [across, up, back])
    return [
      at(board.left, board.foot, wall),
      at(board.right, board.top, board.front),
    ]
  }
  /** Whether that spot is on the board, for whoever sees that from in front of a small
   * bookcase and has it moved like that. */
  isOnBoard(moved: Point, spot: [number, number]) {
    const { isAround, place, plan, renderer, size } = this
    if (!plan || !isAround || place !== 'books') return false
    const shift = roomMoved(moved, renderer.eye, size)
    if (this.wallAt(shift, spot) === 'board') return true
    return isOnBox(renderer, ...this.box(plan), shift, spot)
  }

  /** Where somebody who looked straight at the board would have what is at that spot of the
   * screen. */
  straight(moved: Point, [left, top]: [number, number]): [number, number] {
    const { board, renderer, size, stand } = this
    if (!board || !stand || renderer.turned === QUARTER) return [left, top]
    const { eye } = renderer
    const eyes = eyesFor(roomMoved(moved, eye, size), eye)
    const ray = rayOf(renderer, [left, top])
    // From there it goes to the board, or to the other wall. None of the board is on that.
    const on = flat(board, 'board', eyes)
    const far = ray[0] > 0 ? (on[2] - board.plane) / ray[0] : Infinity
    const beside = ray[2] < 0 ? (on[0] - board.corner) / -ray[2] : Infinity
    const by = Math.min(far, beside)
    const { spot, zoom } = stand
    return [
      spot.left + (on[0] + by * ray[2] - board.left) * zoom,
      spot.top + (board.top - on[1] - by * ray[1]) * zoom,
    ]
  }

  /** Has the writing moved like that, and tells the page what the scene draws. */
  private lay(drawn: Wall['place'] | 'beside', moves = '') {
    const { stage, writing } = this.page!
    if (stage.dataset.drawn !== drawn) stage.dataset.drawn = drawn
    writing.style.transform = moves
  }
  /** What brings the writing to where the board is in the room, which is moved by `shift`.
   * That is `isNear`, or else it goes out of the way. */
  private broughtTo(shift: Point, isNear: boolean) {
    const { board, renderer, stand } = this
    // Along the board one goes away from the corner of the room.
    const { left, top, plane } = board!
    const corner = folded(board!, 'board', [left, top, plane])
    const at = corner.map((n, i) => n + shift[i]) as Point
    const { off, moves } = onWall(renderer, at, [0, 0, 1], stand!)
    this.off = off
    // Safari keeps all of the writing ready that it isn't sure to be out of sight, which it
    // never is of what is seen from the side.
    if (isNear) return moves
    return `translateY(${-outOfSight(stand!, renderer.height)}px)`
  }

  /**
   * Moves the writing to where the board is, with the bookcase moved like that. Says
   * whether any of that is in sight, and is told whether any of the room is.
   */
  follow(moved: Point, isAround = false) {
    const { inked, page, place, plan, stand, board, renderer, room, size } =
      this
    this.isAround = isAround
    inked.isOn = place === 'books'
    inked.isCovered = !!page
    if (!page || !stand || !board || !room || !plan) return true
    this.off = place === 'board' ? 0 : Infinity
    // Whoever looks along the shelves sees nothing but those. That goes on for minutes, so
    // nothing is worked out for a board that is out of sight.
    if (inked.isOn && !isAround) {
      this.lay('books')
      return (this.isWithin = this.isSeen = true)
    }
    const { width, height, eye } = renderer
    const shift = roomMoved(moved, eye, size)
    const [from, to] = this.box(plan).map(
      (at) => at.map((n, i) => n + shift[i]) as Point,
    )
    // From in front of a small bookcase one sees the near end of the board as well, with the
    // page on it until there is a picture of that.
    if (inked.isOn && !inked.ink) inked.write(page.read())
    const isBeside =
      inked.isOn && !inked.isThere && isInSight(renderer, from, to)
    const isAside = place === 'board' && renderer.turned !== QUARTER
    const isMoved = isBeside || isAside || place === 'between'
    const isNear = isMoved && isInSight(renderer, from, to, NEAR * width)
    this.lay(
      isBeside ? 'beside' : place,
      isMoved ? this.broughtTo(shift, isNear) : '',
    )
    const hung = hungIn(room, size)
    const isThere = (left: number) =>
      isOn(renderer, hung, shift, [left, height / 2])
    this.isWithin = isThere(0) && isThere(width)
    const { wide, foot, crown, rear, ahead } = hung
    const [x, y, z] = shift
    return (this.isSeen = isInSight(
      renderer,
      [x - wide, y + foot, z + rear],
      [x + wide, y + crown, z + ahead],
    ))
  }
}
