import { clamp, smooth } from './easing'
import type { Spot } from './walk'

/** By this far from the end the window has the size of the page again. */
const NARROWS = 0.16
/** How far it opens past the edges of the screen, and what it may show around the
 * board, should that grow in the meantime. */
const PAST = 120
const SPARE = 600
/** How far the surface of the board goes on behind the tray. */
const TUCKED = 20
/** The picture of the tray is empty for so much at its foot, and the frame at the
 * sides goes on behind it. */
const EMPTY = 3

/**
 * The page is a window onto the board, which can be much larger than a screen.
 * While the reader steps back it opens up until all of the board is in it. Its
 * scroller only gets larger on all sides, so it stays where it is scrolled to, and
 * from frame to frame nothing changes that has to be laid out again.
 */
export class PageWindow {
  /** Where on the page the board is, down to its tray, and what one sees of it at
   * rest. */
  readonly spot: Spot
  private view: Spot
  /** What there is of the page below the tray. */
  readonly under: number = 0
  /** How far down the board its stand holds it. On a long one that is as far down
   * the screen at rest, and halfway down the board once all of that is in sight. */
  readonly hung: number = 0
  private hungAtRest = 0
  /** How much of the board is out of sight at rest, below and altogether. */
  readonly drop: number = 0
  private hidden = 0
  /** How far above the middle of the tray the writing ends by itself. */
  private ends = 0
  /** How far the panels of the wall go up with the tray, and the stand is out of
   * its place, both in pixels downwards. */
  risen = 0
  /** How much of the board is out of sight, above and below. */
  cut = 0
  slid = 0
  /** The shadow that the board has on the wall. */
  readonly shadow: string = ''
  private page: HTMLElement
  private board: HTMLElement | null
  private top: HTMLElement | null
  private tray: HTMLElement | null
  private shine: HTMLElement | null
  private surface: HTMLElement | null
  private light: Spot
  private columns: HTMLElement[]

  constructor(page: HTMLElement) {
    this.page = page
    const find = (name: string) => page.querySelector<HTMLElement>(name)
    const board = (this.board = find('.board'))
    this.top = find('.whiteboard-top')
    this.tray = find('.whiteboard-tray')
    this.shine = find('.whiteboard-shine')
    this.surface = find('.board-surface')
    // One that still glides would come out of its stand. It stops between two
    // columns if need be, and is only straightened once it is out of sight.
    if (board) {
      const { scrollLeft: left, scrollTop: top } = board
      board.style.scrollSnapType = 'none'
      board.style.overflow = 'hidden'
      board.scrollTo({ left, top, behavior: 'instant' })
    }
    const { x, y } = page.getBoundingClientRect()
    const spotOf = (el: HTMLElement | null) => {
      const { left, top, width, height } = (el ?? page).getBoundingClientRect()
      return { left: left - x, top: top - y, width, height }
    }
    const spot = (this.spot = spotOf(find('.whiteboard')))
    const view = (this.view = spotOf(board))
    this.light = spotOf(this.shine)
    this.columns = [...page.querySelectorAll<HTMLElement>('.board-column')]
    const held = this.columns.map((column) => {
      const { top } = column.parentElement!.getBoundingClientRect()
      const { paddingTop } = getComputedStyle(column.parentElement!)
      return column.getBoundingClientRect().top - top - parseFloat(paddingTop)
    })
    const side = find('.whiteboard-side')
    if (board && this.tray && side) {
      const tray = spotOf(this.tray)
      const wall = find('.whiteboard-wall')!
      this.shadow = getComputedStyle(wall, '::before').boxShadow
      this.under = view.top + view.height - tray.top - tray.height
      const hung = parseFloat(getComputedStyle(side, '::before').height)
      this.hungAtRest = view.top + hung - spot.top
      this.hung = (hung / view.height) * spot.height
      spot.height -= this.under
      view.height -= this.under
      this.light.height -= this.under + TUCKED
    }
    const surface = spotOf(this.surface)
    this.ends = spot.top + spot.height - surface.top - surface.height - TUCKED
    this.columns.forEach(({ style }, i) =>
      style.setProperty('--held', held[i] + 'px'),
    )
    page.parentElement!.setAttribute('data-between', '')
    if (!board) return
    this.drop = Math.max(0, spot.top + spot.height - view.top - view.height)
    this.hidden = this.drop + Math.max(0, view.top - spot.top)
    const beyond = Math.max(
      board.scrollWidth - board.clientWidth,
      board.scrollHeight - board.clientHeight,
    )
    board.dataset.beyond = String(beyond + SPARE)
    board.style.setProperty('--beyond', beyond + SPARE + 'px')
    board.style.setProperty('--under', this.under + 'px')
    board.style.setProperty('--tucked', this.under + TUCKED + 'px')
  }

  /** The page is an ordinary one again. */
  close() {
    const { page, board, top, tray, shine } = this
    page.parentElement?.removeAttribute('data-between')
    page.style.transform = ''
    for (const el of [top, tray, shine]) if (el) el.style.transform = ''
    if (this.surface) this.surface.style.clipPath = ''
    for (const { style } of this.columns) style.removeProperty('--held')
    if (!board) return
    delete board.dataset.beyond
    for (const name of [
      '--beyond',
      '--under',
      '--tucked',
      'clip-path',
      'overflow',
      'scroll-snap-type',
    ])
      board.style.removeProperty(name)
    // Chrome straightens it by itself, and Safari only once it is moved at all.
    board.scrollTo({ left: board.scrollLeft + 1, behavior: 'instant' })
  }

  /**
   * Moves the page across and down, as large as `near`. The frame of the board and
   * its tray stay at the edges of the window, as they do when it is scrolled,
   * until all of the board is inside.
   */
  move(
    [across, down]: number[],
    near: number,
    [width, height]: number[],
    at: number,
  ) {
    const { page, board, view, spot, light } = this
    page.style.transform = `scale(${near}) translate(${across}px, ${down}px)`
    if (!board) return
    const open = 1 - smooth(clamp((at - 1 + NARROWS) / NARROWS))
    /** Which spot of the page is at that height of the screen. */
    const under = (y: number) => (y - height / 2) / near + height / 2 - down
    const first = under(view.top - (view.top + PAST) * open)
    const end = view.top + view.height
    const last = under(end + (height - end + PAST) * open)
    const above = Math.max(0, first - spot.top)
    const below = Math.max(0, spot.top + spot.height - last)
    if (this.top) this.top.style.transform = `translateY(${above}px)`
    if (this.tray) this.tray.style.transform = `translateY(${-below}px)`
    this.risen = -below
    this.cut = above + below
    const seen = this.hidden ? clamp(1 - this.cut / this.hidden) : 1
    this.slid = (this.hungAtRest - this.hung) * (1 - seen)
    // The light is on all of the board that is in sight, and never on less.
    const seenFrom = width / 2 - width / 2 / near - across
    const left = Math.min(light.left, Math.max(spot.left, seenFrom))
    const right = Math.max(
      light.left + light.width,
      Math.min(spot.left + spot.width, seenFrom + width / near),
    )
    const wide = (right - left) / light.width
    const high = (spot.height - above - below - TUCKED) / light.height
    if (this.shine)
      this.shine.style.transform = `translate(${left - spot.left}px, ${above}px) scale(${wide}, ${high})`
    // The writing goes behind the tray, and not out from under it.
    const past = Math.max(0, below - this.ends)
    if (this.surface)
      this.surface.style.clipPath = past ? `inset(0 -60px ${past}px)` : ''
    // What is outside of the window, where that has not reached the screen's edge.
    const beyond = Number(board.dataset.beyond)
    const [up, low] = [
      beyond - view.top + first,
      beyond + this.under + end - last + EMPTY,
    ].map((n) => Math.max(0, n))
    board.style.clipPath =
      (above || below) && open < 1 ? `inset(${up}px 0 ${low}px)` : ''
  }
}
