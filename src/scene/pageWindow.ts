import { clamp, smooth } from './easing'
import type { Spot } from './walk'

/** By this far from the end the window has the size of the page again. */
const NARROWS = 0.16
/** How far it opens past the edges of the screen, and what it may show around the
 * board, should that grow in the meantime. */
const PAST = 120
const SPARE = 600

/**
 * The page is a window onto the board, which can be much larger than a screen.
 * While the reader steps back it opens up until all of the board is in it. Its
 * scroller only gets larger on all sides, so it stays where it is scrolled to, and
 * from frame to frame nothing changes that has to be laid out again.
 */
export class PageWindow {
  /** Where on the page the board is, and what of it one sees at rest. */
  readonly spot: Spot
  private view: Spot
  /** How far it has opened, from 0 to 1. */
  open = 0
  private page: HTMLElement
  private board: HTMLElement | null
  private top: HTMLElement | null
  private foot: HTMLElement | null
  private columns: HTMLElement[]

  constructor(page: HTMLElement) {
    this.page = page
    const find = (name: string) => page.querySelector<HTMLElement>(name)
    const board = (this.board = find('.board'))
    this.top = find('.whiteboard-top')
    this.foot = find('.whiteboard-foot')
    const { x, y } = page.getBoundingClientRect()
    const spotOf = (el: HTMLElement | null) => {
      const { left, top, width, height } = (el ?? page).getBoundingClientRect()
      return { left: left - x, top: top - y, width, height }
    }
    this.spot = spotOf(find('.whiteboard'))
    this.view = spotOf(board)
    this.columns = [...page.querySelectorAll<HTMLElement>('.board-column')]
    const held = this.columns.map((column) => {
      const { top } = column.parentElement!.getBoundingClientRect()
      const { paddingTop } = getComputedStyle(column.parentElement!)
      return column.getBoundingClientRect().top - top - parseFloat(paddingTop)
    })
    this.columns.forEach(({ style }, i) =>
      style.setProperty('--held', held[i] + 'px'),
    )
    page.parentElement!.setAttribute('data-between', '')
    if (!board) return
    const beyond = Math.max(
      board.scrollWidth - board.clientWidth,
      board.scrollHeight - board.clientHeight,
    )
    board.dataset.beyond = String(beyond + SPARE)
    board.style.setProperty('--beyond', beyond + SPARE + 'px')
  }

  /** The page is an ordinary one again. */
  close() {
    const { page, board, top, foot } = this
    page.parentElement?.removeAttribute('data-between')
    page.style.transform = ''
    for (const el of [top, foot]) if (el) el.style.transform = ''
    for (const { style } of this.columns) style.removeProperty('--held')
    if (!board) return
    delete board.dataset.beyond
    board.style.removeProperty('--beyond')
    board.style.clipPath = ''
  }

  /**
   * Moves the page across and down, as large as `near`. The frame of the board and
   * its tray stay at the edges of the window, as they do when it is scrolled,
   * until all of the board is inside.
   */
  move(across: number, down: number, near: number, height: number, at: number) {
    const { page, board, view, spot } = this
    page.style.transform = `scale(${near}) translate(${across}px, ${down}px)`
    const open = 1 - smooth(clamp((at - 1 + NARROWS) / NARROWS))
    this.open = open
    if (!board) return
    /** Which spot of the page is at that height of the screen. */
    const under = (y: number) => (y - height / 2) / near + height / 2 - down
    const first = under(view.top - (view.top + PAST) * open)
    const end = view.top + view.height
    const last = under(end + (height - end + PAST) * open)
    const above = Math.max(0, first - spot.top)
    const below = Math.max(0, spot.top + spot.height - last)
    if (this.top) this.top.style.transform = `translateY(${above}px)`
    if (this.foot) this.foot.style.transform = `translateY(${-below}px)`
    // What is outside of the window, where that has not reached the screen's edge.
    const beyond = Number(board.dataset.beyond)
    const [up, low] = [beyond - view.top + first, beyond - (last - end)].map(
      (n) => Math.max(0, n),
    )
    board.style.clipPath =
      (above || below) && open < 1 ? `inset(${up}px 0 ${low}px)` : ''
  }
}
