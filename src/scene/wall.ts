import type { Room } from './bookcase'
import type { Point } from './geometry'
import { Turn } from './turn'
import { standing, walk, type Standing } from './walk'
import { PageWindow } from './pageWindow'

/** A few pixels are no other line. */
const CLOSE = 4

/**
 * The wall beside the bookcase, and the board that stands before it, which is the
 * Overview. None of it is drawn on the canvas. There is only the bookcase on that,
 * and around it the page shows, which moves along with the shelves.
 */
export class Wall extends Turn {
  private hung?: {
    page: PageWindow
    canvas: HTMLElement
    /** What is around the board, and the part of that which moves. */
    around: HTMLElement
    room: HTMLElement
  }
  private board?: Standing
  private size = [0, 0, 0]
  /** How far the page is from its place at the most, in pixels. */
  private off = 0

  /** Lets the page go along, until `leave`. */
  hang(
    page: HTMLElement,
    canvas: HTMLElement,
    room: Room,
    size: [width: number, height: number, eye: number],
  ) {
    this.leave()
    const board = new PageWindow(page)
    this.size = size
    this.board = standing(room, size, board.spot)
    const around = page.parentElement!.querySelector<HTMLElement>('.beside')!
    const moved = around.firstElementChild as HTMLElement
    this.hung = { page: board, canvas, around, room: moved }
    const { left, top, floor, width, height } = this.board
    const places = { left, top, floor, width, height }
    const { k, end, cap, rear } = room
    const rest = { k, end, cap, rear, eye: size[2] }
    for (const [name, n] of Object.entries({ ...places, ...rest }))
      around.style.setProperty('--' + name, String(n))
  }

  /** The page is an ordinary one again. */
  leave() {
    if (!this.hung) return
    const { page, canvas, around, room } = this.hung
    page.close()
    canvas.style.visibility = ''
    for (const el of [around, room]) el.removeAttribute('style')
    this.hung = undefined
  }

  get isHung() {
    return !!this.hung
  }

  /** Whether the page is as good as in its place, so that a finger lifts from the
   * line that it pressed. */
  get isThere() {
    return this.off < CLOSE
  }

  /** How far this moves the shelves: across, up, and back. */
  shift(): Point {
    if (!this.at || !this.board) return [0, 0, 0]
    return walk(this.board, this.size[2], this.at)
  }

  /**
   * Moves the page to where the shelves are seen from. Says whether any of the
   * bookcase is still in sight.
   */
  follow([x, y, z]: Point, { end, rear }: Room) {
    if (!this.hung || !this.board) return true
    const { page, canvas, around, room } = this.hung
    const [width, height, eye] = this.size
    const near = eye / (eye - z)
    const [across, up] = this.board.page
    page.move(across + x, -up - y, near, height, this.at)
    this.off =
      Math.abs(across + x) +
      Math.abs(up + y) +
      ((1 - near) * Math.max(width, height)) / 2
    // At rest there is only the wall itself around the board.
    around.style.opacity = String(page.open)
    room.style.transform = `perspective(${eye}px) translate3d(${x}px, ${-y}px, ${z}px)`
    // From in front of the board, the last one sees of it is its far edge.
    const isSeen = ((end + x) * eye) / (eye - z - rear) > -width / 2
    canvas.style.visibility = isSeen ? '' : 'hidden'
    return isSeen
  }
}
