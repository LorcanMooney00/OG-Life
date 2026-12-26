import type { Room } from './bookcase'
import { clamp, mix, smooth } from './easing'
import type { Point } from './geometry'
import { Turn } from './turn'
import {
  floorSeen,
  isInSight,
  standing,
  walk,
  type Path,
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
/** How long the reader takes to turn to a board that has grown on the way. */
const EASES = 450

/**
 * The wall beside the bookcase, and the board that stands before it, which is the
 * Overview. None of it is drawn on the canvas. There is only the bookcase on that,
 * and around it the page shows, which moves along with the shelves.
 */
export class Wall extends Turn {
  private hung?: {
    page: PageWindow
    of: HTMLElement
    canvas: HTMLElement
    /** What is around the board, and the part of that which moves. */
    around: HTMLElement
    room: HTMLElement
    /** What gives way to the wall behind the page. */
    walls: HTMLElement[]
    /** The floor, from the wall to the reader. */
    floors: { style: CSSStyleDeclaration; piece: Piece }[]
    watch: ResizeObserver
    again: () => void
  }
  private board?: Standing
  private size = [0, 0, 0]
  /** The way that the reader was on when something came on the board, how far the
   * board is moved for its writing to stay where it was, and how much of that is
   * left, from 1 to 0. */
  private before?: Path
  private slip = 0
  private fresh = 0
  /** How far the page is from its place at the most, in pixels. */
  private off = 0

  /**
   * Lets the page go along, until `leave`. When something comes or grows on it on the
   * way, it is hung anew and shown once more before anyone sees it.
   */
  hang(
    page: HTMLElement,
    canvas: HTMLElement,
    room: Room,
    size: [width: number, height: number, eye: number],
    show: () => void,
  ) {
    const isAnew = this.hung?.of === page && String(size) === String(this.size)
    const before = isAnew && this.at ? this.path() : undefined
    const stood = this.writing()
    let watch = this.hung?.watch
    if (isAnew) this.hung!.page.close(true)
    else {
      this.leave()
      // By then the board has settled around what the reader looks at.
      watch = new ResizeObserver(() => {
        if (!this.hung?.page.hasGrown()) return
        this.hung.again()
        show()
      })
    }
    const board = new PageWindow(page, isAnew ? this.hung!.page.beyond : 0)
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
      of: page,
      canvas,
      around,
      room: moved,
      walls,
      floors,
      watch: watch!,
      again: () => this.hang(page, canvas, room, size, show),
    }
    if (!isAnew) for (const part of board.parts) watch!.observe(part)
    this.before = before
    this.slip = 0
    this.slip = before ? stood - this.writing() : 0
    this.fresh = before ? 1 : 0
    const { page: middle, near } = this.board
    const { left, top, floor, width, height } = this.board
    const { k, end, cap, rear } = room
    const { under, hung } = board
    const [wide, high, eye] = size
    const wall = {
      ...{ wide, high },
      // The board may be moved away from the bookcase for a while.
      reachLeft: middle[0] - end + Math.max(0, this.slip),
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
    const cast = { width, height, shadow: board.shadow }
    // From the knob down to the foot.
    drawRoom(around, wall, cast, pieces, top - hung + 86 - floor)
  }

  /** The page is an ordinary one again. */
  leave() {
    if (!this.hung) return
    const { page, canvas, around, room, walls, floors, watch } = this.hung
    watch.disconnect()
    page.close(false, this.at === 1)
    canvas.style.visibility = ''
    for (const el of [around, room, ...walls]) el.removeAttribute('style')
    for (const { style } of floors) style.cssText = ''
    this.hung = undefined
    this.before = undefined
    this.slip = this.fresh = 0
  }

  /** How much of what has changed on the way is still to be made up for. */
  private get old() {
    return smooth(this.fresh)
  }

  /** How far across the writing on the board is. */
  private writing() {
    if (!this.hung || !this.board) return 0
    return this.board.page[0] + this.hung.page.middle + this.slip * this.old
  }

  /** The way to the board, which goes over from the one before to that of now. */
  private path(): Path {
    const { board, before, old } = this
    if (!before || !old) return board!
    const over = (now: number[], was: number[]) =>
      now.map((n, i) => mix(n, was[i], old))
    return {
      page: over(board!.page, before.page),
      whole: over(board!.whole, before.whole),
      near: mix(board!.near, before.near, old),
    }
  }

  step(ms: number) {
    const page = this.hung?.page
    // If it has grown as well, the board has yet to settle, and `watch` sees to it.
    if (page?.hasSlid() && !page.hasGrown()) this.hung!.again()
    const { left, fresh } = this
    const isMoving = super.step(ms)
    // It is all made up for when the reader gets there, or sooner.
    this.fresh = isMoving
      ? Math.max(
          0,
          Math.min(
            (fresh * this.left) / left,
            fresh - (left - this.left) / EASES,
          ),
        )
      : 0
    return isMoving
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
    return walk(this.path(), this.size[2], this.at)
  }

  /**
   * Moves the page to where the shelves are seen from. Says whether any of the
   * bookcase is still in sight.
   */
  follow([x, y, z]: Point, bookcase: Room) {
    if (!this.hung || !this.board) return true
    const { page, canvas, around, room, walls, floors } = this.hung
    const { end, rear } = bookcase
    const [width, height, eye] = this.size
    const near = eye / (eye - z)
    const [middle, up] = this.board.page
    const slip = this.slip * this.old
    const across = middle + slip
    if (this.slip) around.style.setProperty('--moved', String(slip))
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
