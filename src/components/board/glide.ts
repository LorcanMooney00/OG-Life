import { behindKeyboard } from '../../lib/keyboard'
import { seesBoth } from '../../lib/hands/overall'
import { bringLine } from './bringLine'
import type { Mover } from './mover'
import type { Drawn, Place } from './place'
import { both, type Point } from '../../lib/hands/rest'

/** What knows how the board is laid out, and makes a place that is a few pixels beside
 * a column straight. */
type Laid = {
  straight: (x: number) => number
  drawn: () => Drawn
  /** Where it is at its usual size, as it starts. */
  home?: () => Point
}

/** It is almost there after three times as long, in milliseconds. */
const GENTLY = 160

/** There is only one board. */
let mover: Mover | undefined
let laid: Laid | undefined
const followers = new Set<() => void>()
const tell = () => followers.forEach((moved) => moved())
export function setMover(now?: Mover, view?: Laid) {
  mover = now
  laid = view
  if (mover) mover.onShow = tell
  tell()
}

/** Tells of each picture in which the board was moved, or laid out anew, before that is
 * painted, until what it returns is called. Also when there is one, or none any more. */
export function followMover(moved: () => void) {
  followers.add(moved)
  return () => void followers.delete(moved)
}
/** Where the board is on the screen in this picture, if there is one. */
export function placeOf(): Place | undefined {
  if (!mover || !laid) return
  mover.find()
  const { zoom, scale, seen, overall } = mover
  const { spot, within, ...drawn } = laid.drawn()
  // It grows from where the wall right around it begins.
  const [x, y] = both((i) => seen[i] - (zoom - 1) * within[i])
  const { left, top } = spot
  return {
    ...{ ...drawn, zoom, scale, overall },
    spot: { ...spot, left: left - x, top: top - y },
  }
}

/** Moves the board gently to where `go` would bring it at once. */
export function glide(board: HTMLElement, go: () => void) {
  const spotOf = (): Point => [board.scrollLeft, board.scrollTop]
  if (!mover || !laid) return go()
  const [left, top] = spotOf()
  // What is looked for is measured as large as it is.
  board.style.transform = ''
  go()
  const to = spotOf()
  board.scrollTo({ left, top, behavior: 'instant' })
  // Nobody asked for more than that. On a large board a column can be wider than the screen,
  // and the line may begin right at the edge.
  const isThere = to[0] === left || mover.zoom > 1
  mover.glide([isThere ? to[0] : laid.straight(to[0]), to[1]])
}

/** Brings a line of the board into sight, with room for the choices under it. */
export const showLine = (line: Element) => mover && bringLine(line, mover)

/** Has it go up for what a phone's keyboard hides of those, as far as it goes, and says
 * whether it did. While the reader walks up to a line, that stays as high up on the screen.
 * On any other way nobody knows yet what will be hidden. */
export function raise(line: Element) {
  if (mover?.isMoving && mover.goal === mover.zoom) return false
  mover?.push([0, behindKeyboard(line, mover.goal)], GENTLY)
  return true
}

/** Whether the reader has it any smaller than usual. */
export const isSmaller = () => !!mover && mover.zoom < 1

/** Whoever left it to go to the shelves with both walls in sight finds it as it starts, or
 * nothing would happen when they come back. */
export function leaveCorner() {
  if (seesBoth(mover?.overall) && laid?.home) mover!.goTo(laid.home())
}

/** Has the board stand still at once, and nobody step back from it any more. */
export const halt = () => mover?.halt()

/** How many times as large as it is laid out something is on the screen now. Only what is
 * on the board is any larger or smaller, and nothing that opens over that. */
export const seenAs = (el: Element) =>
  mover && el.closest('dialog, .board')?.matches('.board')
    ? mover.zoom * mover.scale
    : 1
