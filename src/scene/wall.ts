import type { Room } from './bookcase'
import { clamp, mix, smooth } from './easing'
import type { Point } from './geometry'
import { Turn } from './turn'
import {
  isInSight,
  OVER_RAIL,
  roomSeen,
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
 * The wall beside the bookcase, and the board that hangs on it, which is the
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
  /** The same for a page that is let go halfway and hung again, as for turning back. */
  private kept?: { of: HTMLElement; path: Path; writing: number }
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
    this.keep()
    const kept = this.kept?.of === page && this.at ? this.kept : undefined
    const before = kept?.path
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
    const { floors: pieces, wall: seen } = roomSeen(
      this.board,
      room,
      size,
      before,
    )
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
    this.slip = kept ? kept.writing - this.writing() : 0
    this.fresh = before ? 1 : 0
    this.kept = undefined
    const { page: middle, plane } = this.board
    const { left, top, floor, width, height } = this.board
    const { k, end, cap, rear } = room
    const [wide, high, eye] = size
    // From where the reader is at the end, in pixels of the page.
    const larger = (eye + plane - rear) / eye
    const across = (x: number) => (x - middle[0]) / larger
    const down = (y: number) => (middle[1] - y) / larger
    const [cornerLeft, cornerTop] = [left - middle[0], middle[1] - top]
    const wall = {
      ...{ wide, high, cornerLeft, cornerTop },
      // The board may be moved away from the bookcase for a while.
      from: across(seen.from) - Math.max(0, this.slip),
      to: across(seen.to) - Math.min(0, this.slip),
      up: down(seen.up),
      panel: cornerTop + height + OVER_RAIL,
      ground: down(floor),
    }
    const numbers = {
      ...wall,
      ...{ floor, width, height, larger },
      ...{ k, end, cap, rear },
      ...{ px: middle[0], py: middle[1] },
      around: AROUND,
    }
    for (const [name, n] of Object.entries(numbers))
      around.style.setProperty('--' + name, String(n))
    drawRoom(around, wall, { width, height, shadow: board.shadow }, pieces)
  }

  rest(at: number) {
    super.rest(at)
    this.kept = undefined
  }

  /** Remembers where the page is, if it is on its way. */
  private keep() {
    if (!this.hung || !this.board || !this.at) return
    const { of } = this.hung
    this.kept = { of, path: this.path(), writing: this.writing() }
  }

  /** The page is an ordinary one again. */
  leave() {
    if (!this.hung) return
    const { page, canvas, around, room, walls, floors, watch } = this.hung
    watch.disconnect()
    if (this.at < 1) this.keep()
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
      plane: board!.plane,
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
    const { plane } = this.board
    const [width, height, eye] = this.size
    const near = eye / (eye - z - plane)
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
