import type { Room } from './bookcase'
import { clamp, mix, smooth } from './easing'
import type { Point } from './geometry'
import { Turn } from './turn'
import {
  isInSight,
  roomSeen,
  standing,
  walk,
  type Path,
  type Piece,
  type Standing,
} from './walk'
import { PageWindow } from './pageWindow'
import { planOf, type Pens, type Plan } from './room/plan'
import { AROUND, drawRoom } from './roomPictures'

/** A few pixels are no other line. */
const CLOSE = 4
/** From here on a sharper wall comes up over the canvases, which is that of the page. */
const FADES = 0.96
/** It goes on for this much beside the screen, as the reader is a little further back. */
const ROUND = 40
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
    /** The wall as the reader sees it in the end. */
    last: HTMLElement
    /** The floor, from the wall to the reader. */
    floors: { style: CSSStyleDeclaration; piece: Piece }[]
    watch: ResizeObserver
    again: () => void
  }
  private board?: Standing
  /** Where everything is while the reader is on the way. */
  plan?: Plan
  private size = [0, 0, 0]
  /** The way that the reader was on when something came on the board, how far the
   * board is moved across and up for its writing to stay where it was, and how much
   * of that is left, from 1 to 0. */
  private before?: Path
  private slip = [0, 0]
  /** The same for a page that is let go halfway and hung again, as for turning back. */
  private kept?: { of: HTMLElement; path: Path; writing: number[] }
  private fresh = 0
  /** How large the page still is for a reader who has stepped back from it. */
  private scale = 1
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
    /** Puts the room and the board in their places. */
    arrange: (plan: Plan) => void,
  ) {
    const isAnew = this.hung?.of === page && String(size) === String(this.size)
    this.keep()
    const kept = this.kept?.of === page && this.at ? this.kept : undefined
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
    this.board = standing(room, size, board.spot, board.rail)
    this.plan = planOf(room, this.board, room.rear, this.pensOn(page))
    arrange(this.plan)
    const before =
      kept?.path ??
      (this.scale < 1 ? { ...this.board, ends: this.scale } : undefined)
    this.scale = 1
    const around = page.parentElement!.querySelector<HTMLElement>('.beside')!
    const all = (name: string) => [
      ...around.querySelectorAll<HTMLElement>(name),
    ]
    const [moved] = all('.beside-room')
    const [last] = all('.far-end')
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
      last,
      floors,
      watch: watch!,
      again: () => this.hang(page, canvas, room, size, show, arrange),
    }
    if (!isAnew) for (const part of board.parts) watch!.observe(part)
    this.before = before
    this.slip = [0, 0]
    const writing = this.writing()
    if (kept) this.slip = kept.writing.map((n, i) => n - writing[i])
    this.fresh = before ? 1 : 0
    this.kept = undefined
    const { page: middle, plane } = this.board
    const { left, top, floor, width, height } = this.board
    const [wide, high, eye] = size
    // From where the reader is at the end, in pixels of the page.
    const larger = (eye + plane - room.rear) / eye
    const across = (x: number) => (x - middle[0]) / larger
    const down = (y: number) => (middle[1] - y) / larger
    const [cornerLeft, boardTop] = [left - middle[0], middle[1] - top]
    // What is cut off a long board is still there at the end.
    const [above, below] = board.cut
    const cornerTop = boardTop - above
    const wall = {
      ...{ cornerLeft, cornerTop },
      // The board may be moved away from the bookcase for a while.
      from: across(seen.from) - Math.max(0, this.slip[0]),
      to: across(seen.to) - Math.min(0, this.slip[0]),
      up: down(seen.up),
      panelTop: boardTop + height + board.rail,
      ground: down(floor),
    }
    const { shadow, rail } = board
    const [endLeft, endTop] = [wide / -2 - ROUND, high / -2 - ROUND]
    const end = {
      ...{ left: endLeft, top: endTop, cornerLeft, cornerTop, rail, shadow },
      ...{ width, height: above + height + below },
    }
    const numbers = {
      ...wall,
      ...{ floor, width, height, larger },
      ...{ k: room.k, end: room.end, cap: room.cap, rear: room.rear },
      ...{ px: middle[0], py: middle[1], moved: 0, raised: 0 },
      ...{ boardTop, endLeft, endTop },
      around: AROUND,
    }
    for (const [name, n] of Object.entries(numbers))
      around.style.setProperty('--' + name, String(n))
    drawRoom(around, wall, { width, height, shadow }, end, pieces)
  }

  /** Where on its ledge the pens lie. */
  private pensOn(page: HTMLElement) {
    const board = page.querySelector<HTMLElement>('.whiteboard')
    const pens: Pens = {}
    for (const pen of ['blue', 'green', 'black'] as const) {
      const at = parseFloat(board?.style.getPropertyValue(`--${pen}-pen`) ?? '')
      if (!isNaN(at)) pens[pen] = this.board!.left + at
    }
    return pens
  }

  rest(at: number, scale = 1) {
    super.rest(at)
    this.kept = undefined
    this.scale = scale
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
    const { page, canvas, around, room, last, floors, watch } = this.hung
    watch.disconnect()
    if (this.at < 1) this.keep()
    page.close(false, this.at === 1)
    canvas.style.visibility = ''
    for (const el of [around, room, last]) el.removeAttribute('style')
    for (const { style } of floors) style.cssText = ''
    this.hung = undefined
    this.before = undefined
    this.slip = [0, 0]
    this.fresh = 0
  }

  /** How much of what has changed on the way is still to be made up for. */
  private get old() {
    return smooth(this.fresh)
  }

  /** How far across the writing on the board begins, and how high up. */
  private writing() {
    if (!this.hung || !this.board) return [0, 0]
    const { page, top } = this.board
    const { opens, cut } = this.hung.page
    const slip = this.slip.map((n) => n * this.old)
    return [page[0] + opens + slip[0], top + cut[0] + slip[1]]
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
      ends: mix(1, before.ends, old),
      plane: board!.plane,
      shelf: board!.shelf,
    }
  }

  step(ms: number) {
    if (this.hung?.page.hasSlid()) this.hung.again()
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
    // TRIAL: from where a picture is taken, see kit-room: the middle of it on the wall,
    // and how large the board is there. It goes before any of this is live.
    const { stage } = globalThis as { stage?: (board: Standing) => Point }
    if (stage) {
      const [x, y, size] = stage(this.board)
      const [, , eye] = this.size
      return [-x, -y, eye - this.board.plane - eye / size]
    }
    return walk(this.path(), this.size[2], this.at)
  }

  /**
   * Moves the page to where the shelves are seen from. Says whether any of the
   * bookcase is still in sight.
   */
  follow([x, y, z]: Point, bookcase: Room) {
    if (!this.hung || !this.board) return true
    const { page, around, room, last, floors } = this.hung
    const { end, rear } = bookcase
    const { plane } = this.board
    const [width, height, eye] = this.size
    const near = eye / (eye - z - plane)
    const [moved, raised] = this.slip.map((n) => n * this.old)
    const across = this.board.page[0] + moved
    const up = this.board.page[1] + raised
    if (this.slip.some(Boolean)) {
      around.style.setProperty('--moved', String(moved))
      around.style.setProperty('--raised', String(raised))
    }
    page.move([across + x, -up - y], near)
    const comes = smooth(clamp((this.at - FADES) / (1 - FADES)))
    last.style.opacity = String(comes)
    last.style.visibility = comes ? 'visible' : ''
    this.off =
      Math.abs(across + x) +
      Math.abs(up + y) +
      ((1 - near) * Math.max(width, height)) / 2
    room.style.transform = `perspective(${eye}px) translate3d(${x}px, ${-y}px, ${z}px)`
    for (const { style, piece } of floors)
      style.visibility = isInSight(piece, [x, y, z], bookcase, this.size)
        ? ''
        : 'hidden'
    // From in front of the board, the last one sees of it is its far edge.
    const isSeen = ((end + x) * eye) / (eye - z - rear) > -width / 2
    return isSeen
  }
}
