import type { Room } from './bookcase'
import { clamp, smooth } from './easing'
import type { Point } from './geometry'
import { Turn } from './turn'
import {
  floorSeen,
  isInSight,
  standing,
  walk,
  type Piece,
  type Standing,
} from './walk'
import { PageWindow } from './pageWindow'
import { AROUND, drawRoom } from './roomPictures'

/** A few pixels are no other line. */
const CLOSE = 4
/** From here on the wall of the room gives way to the one behind the page, which it
 * lies over by then. */
const FADES = 0.96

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
    /** What gives way to the wall behind the page. */
    walls: HTMLElement[]
    /** The floor, from the wall to the reader. */
    floors: { style: CSSStyleDeclaration; piece: Piece }[]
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
    const all = (name: string) => [
      ...around.querySelectorAll<HTMLElement>(name),
    ]
    const [moved] = all('.beside-room')
    const walls = all('[data-fades]')
    const pieces = floorSeen(this.board, room, size)
    const floors = all('.beside-floor').map(({ style }, i) => {
      const piece = pieces[i]
      for (const [name, n] of Object.entries(piece))
        style.setProperty('--' + name, String(n))
      return { style, piece }
    })
    this.hung = {
      page: board,
      canvas,
      around,
      room: moved,
      walls,
      floors,
    }
    const { page: middle, near } = this.board
    const { left, top, floor, width, height } = this.board
    const { k, end, cap, rear } = room
    const { under, hung } = board
    const [wide, high, eye] = size
    const wall = {
      ...{ wide, high, reachLeft: middle[0] - end },
      reachRight: wide / 2 / near + 200,
      reachUp: (high * 0.6) / near,
      // The top of the panel is behind the tray.
      panel: high / 2 - 80,
      ground: ((middle[1] - floor) * eye) / (eye - rear),
    }
    const numbers = {
      ...wall,
      ...{ left, top, floor, width, height, near },
      ...{ k, end, cap, rear, under, hung },
      ...{ px: middle[0], py: middle[1] },
      ...{ eye, around: AROUND },
    }
    for (const [name, n] of Object.entries(numbers))
      around.style.setProperty('--' + name, String(n))
    drawRoom(around, wall, { width, height, shadow: board.shadow }, pieces)
  }

  /** The page is an ordinary one again. */
  leave() {
    if (!this.hung) return
    const { page, canvas, around, room, walls, floors } = this.hung
    page.close()
    canvas.style.visibility = ''
    for (const el of [around, room, ...walls]) el.removeAttribute('style')
    for (const { style } of floors) style.cssText = ''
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
  follow([x, y, z]: Point, bookcase: Room) {
    if (!this.hung || !this.board) return true
    const { page, canvas, room, walls, floors } = this.hung
    const { end, rear } = bookcase
    const [width, height, eye] = this.size
    const near = eye / (eye - z)
    const [across, up] = this.board.page
    page.move([across + x, -up - y], near, width)
    this.off =
      Math.abs(across + x) +
      Math.abs(up + y) +
      ((1 - near) * Math.max(width, height)) / 2
    const fades = 1 - smooth(clamp((this.at - FADES) / (1 - FADES)))
    for (const { style } of walls) style.opacity = String(fades)
    room.style.transform = `perspective(${eye}px) translate3d(${x}px, ${-y}px, ${z}px)`
    for (const { style, piece } of floors)
      style.visibility = isInSight(piece, [x, y, z], bookcase, this.size)
        ? ''
        : 'hidden'
    // From in front of the board, the last one sees of it is its far edge.
    const isSeen = ((end + x) * eye) / (eye - z - rear) > -width / 2
    canvas.style.visibility = isSeen ? '' : 'hidden'
    return isSeen
  }
}
