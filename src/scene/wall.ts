import type { Room } from './bookcase'
import { clamp, smooth } from './easing'
import type { Point } from './geometry'
import { Turn } from './turn'
import { standing, walk, type Standing } from './walk'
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
    walls: HTMLElement[]
    /** What is there instead of them in the end. */
    comes: HTMLElement[]
    panel: HTMLElement
    posts: HTMLElement[]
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
    const [panel] = all('.far-panel')
    const [walls, comes] = [all('[data-fades]'), all('[data-comes]')]
    const posts = all('.leg-post')
    this.hung = {
      page: board,
      canvas,
      around,
      room: moved,
      walls,
      comes,
      panel,
      posts,
    }
    const { page: middle, left, top, floor, width, height, near } = this.board
    const { k, end, cap, rear } = room
    const { under, hung, drop } = board
    const numbers = {
      ...{ left, top, floor, width, height, near },
      ...{ k, end, cap, rear, under, hung, drop },
      ...{ px: middle[0], py: middle[1] },
      ...{ wide: size[0], high: size[1], eye: size[2] },
    }
    for (const [name, n] of Object.entries(numbers))
      around.style.setProperty('--' + name, String(n))
    // The whole of the shadow is cast from where the thing itself is out of sight.
    for (const cast of all('.far-cast')) {
      const from = parseFloat(getComputedStyle(cast).getPropertyValue('--from'))
      cast.style.boxShadow = board.shadow.replace(
        /-?[\d.]+px/,
        (across) => parseFloat(across) + from + 'px',
      )
    }
  }

  /** The page is an ordinary one again. */
  leave() {
    if (!this.hung) return
    const { page, canvas, around, room, walls, comes, posts } = this.hung
    page.close()
    canvas.style.visibility = ''
    for (const el of [around, room, ...walls, ...comes, ...posts])
      el.removeAttribute('style')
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
    const { page, canvas, room, walls, comes, panel, posts } = this.hung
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
    for (const { style } of comes) style.opacity = String(1 - fades)
    panel.style.setProperty('--rise', page.risen + 'px')
    for (const { style } of posts) style.translate = `0 ${page.slid}px`
    room.style.transform = `perspective(${eye}px) translate3d(${x}px, ${-y}px, ${z}px)`
    // From in front of the board, the last one sees of it is its far edge.
    const isSeen = ((end + x) * eye) / (eye - z - rear) > -width / 2
    canvas.style.visibility = isSeen ? '' : 'hidden'
    return isSeen
  }
}
