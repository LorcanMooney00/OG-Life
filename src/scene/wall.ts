import type { Room } from './bookcase'
import { clamp, smooth } from './easing'
import type { Point } from './geometry'
import { Turn } from './turn'
import { floorSeen, standing, walk, type Standing } from './walk'
import { PageWindow } from './pageWindow'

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
    /** What gives way to the wall behind the page, what goes up with the tray, and
     * what goes up and down with the knobs of the stand. */
    walls: HTMLElement[]
    risen: HTMLElement[]
    posts: HTMLElement[]
    /** The floor in pieces, from the wall to the reader, and where each begins. */
    floors: { style: CSSStyleDeclaration; from: number }[]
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
    const risen = all('[data-rises]')
    const [walls, posts] = [all('[data-fades]'), all('.leg-post')]
    const { books, lowest, ...sides } = floorSeen(this.board, room, size)
    // The last piece is only seen by who turns from further down.
    const edges = [0, books / 2, books, lowest]
    const floors = all('.beside-floor').map(({ style }, i) => {
      style.setProperty('--begins', String(edges[i]))
      style.setProperty('--deep', String(edges[i + 1] - edges[i]))
      return { style, from: edges[i] }
    })
    this.hung = {
      page: board,
      canvas,
      around,
      room: moved,
      walls,
      risen,
      posts,
      floors,
    }
    const { page: middle, near } = this.board
    const { left, top, floor, width, height } = this.board
    const { k, end, cap, rear } = room
    const { under, hung, drop } = board
    const numbers = {
      ...{ left, top, floor, width, height, near },
      ...{ from: sides.left, to: sides.right },
      ...{ k, end, cap, rear, under, hung, drop },
      ...{ px: middle[0], py: middle[1] },
      ...{ wide: size[0], high: size[1], eye: size[2] },
    }
    for (const [name, n] of Object.entries(numbers))
      around.style.setProperty('--' + name, String(n))
    // The whole of the shadow is cast from where the thing itself is out of sight.
    const [cast] = all('.far-cast')
    const from = parseFloat(getComputedStyle(cast).getPropertyValue('--from'))
    cast.style.boxShadow = board.shadow.replace(
      /-?[\d.]+px/,
      (across) => parseFloat(across) + from + 'px',
    )
  }

  /** The page is an ordinary one again. */
  leave() {
    if (!this.hung) return
    const { page, canvas, around, room, walls, risen, posts, floors } =
      this.hung
    page.close()
    canvas.style.visibility = ''
    for (const el of [around, room, ...walls, ...risen, ...posts])
      el.removeAttribute('style')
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
  follow([x, y, z]: Point, { end, rear }: Room) {
    if (!this.hung || !this.board) return true
    const { page, canvas, room, walls, risen, posts, floors } = this.hung
    const [width, height, eye] = this.size
    const near = eye / (eye - z)
    const [across, up] = this.board.page
    page.move([across + x, -up - y], near, this.size, this.at)
    this.off =
      Math.abs(across + x) +
      Math.abs(up + y) +
      ((1 - near) * Math.max(width, height)) / 2
    const fades = 1 - smooth(clamp((this.at - FADES) / (1 - FADES)))
    for (const { style } of walls) style.opacity = String(fades)
    for (const { style } of risen) {
      style.setProperty('--rise', page.risen + 'px')
      style.setProperty('--cut', page.cut ? page.cut + 'px' : '')
    }
    for (const { style } of posts) style.translate = `0 ${page.slid}px`
    room.style.transform = `perspective(${eye}px) translate3d(${x}px, ${-y}px, ${z}px)`
    // A piece of the floor is only there while its far edge is on the screen.
    const { floor } = this.board
    for (const { style, from } of floors) {
      const far = eye - z - rear - from
      const isSeen = far > 0 && ((floor + y) * eye) / far > -height / 2
      style.visibility = isSeen ? '' : 'hidden'
    }
    // From in front of the board, the last one sees of it is its far edge.
    const isSeen = ((end + x) * eye) / (eye - z - rear) > -width / 2
    canvas.style.visibility = isSeen ? '' : 'hidden'
    return isSeen
  }
}
