import type { Spot } from './walk'

/** What it may show around the board, should that grow in the meantime. */
const SPARE = 600
/** So much of the length of a board is seen from further back: this many screens, and
 * not less than this. All of a long one is more than a phone has the memory to draw.
 * Its ends are out of sight at rest, and also for whoever has stepped back a little. */
const SCREENS = 1.25
const LEAST = 1100
const CUTS = ['--above', '--below']
/** For so many pictures the tab of the turn stays after it. */
const LANDS = 4

/** Ends that at once. */
let landed = () => {}

/** Does the last of a turn after so many pictures, or before the next turn. */
function land(pictures: number, last: () => void) {
  let frame = 0
  landed = () => {
    cancelAnimationFrame(frame)
    landed = () => {}
    last()
  }
  const wait = () => {
    if (!pictures--) return landed()
    frame = requestAnimationFrame(wait)
  }
  wait()
}

/**
 * The page is a window onto the board on its wall, which is larger than the screen.
 * While the reader steps back it is open to all of that. The scroller only gets larger
 * on all sides, so it stays where it is scrolled to, and from frame to frame nothing
 * changes that has to be laid out again.
 */
export class PageWindow {
  /** Where on the page the board is, wherever the reader has moved it, and how much is
   * cut off it at either end. */
  readonly spot: Spot
  readonly cut: number[] = [0, 0]
  /** The shadows that it has on the wall. */
  readonly shadow: string = ''
  /** How far below it the rail on the wall is. */
  readonly rail: number = 0
  /** Where on the page the column begins that the board opens at. */
  readonly opens: number = 0
  /** What has another size when something comes, goes or grows on the board. */
  readonly parts: HTMLElement[]
  private sizes: number[]
  private scrolled: number[]
  private page: HTMLElement
  private board: HTMLElement | null

  /** How much larger the scroller is on each side while the window is open. */
  readonly beyond: number = 0

  /** `before` is how far it was open until now, if it is only measured anew. */
  constructor(page: HTMLElement, before = 0) {
    landed()
    this.page = page
    const find = (name: string) => page.querySelector<HTMLElement>(name)
    const board = (this.board = find('.board'))
    // One that still glides would come away from its wall.
    if (board) {
      const { scrollLeft: left, scrollTop: top } = board
      board.style.overflow = 'hidden'
      board.scrollTo({ left, top, behavior: 'instant' })
    }
    this.scrolled = this.scroll()
    const { x, y } = page.getBoundingClientRect()
    const spotOf = (el: HTMLElement | null) => {
      const { left, top, width, height } = (el ?? page).getBoundingClientRect()
      return { left: left - x, top: top - y, width, height }
    }
    const whole = find('.whiteboard')
    const spot = spotOf(whole)
    const { height: high } = page.getBoundingClientRect()
    const seen = Math.max(LEAST, SCREENS * high)
    if (spot.height > seen) {
      const above = Math.min(
        spot.height - seen,
        Math.max(0, (high - seen) / 2 - spot.top),
      )
      this.cut = [above, spot.height - seen - above]
      spot.top += above
      spot.height = seen
    }
    this.spot = spot
    if (whole) {
      const style = getComputedStyle(whole)
      this.shadow = style.boxShadow
      this.rail = parseFloat(style.getPropertyValue('--rail'))
    }
    this.parts = [
      whole,
      ...page.querySelectorAll<HTMLElement>('.board-column'),
    ].filter((el) => !!el)
    this.sizes = this.measured()
    const opens = '[data-area="goals"], [data-side="middle"]'
    this.opens = spotOf(find(opens)).left
    page.parentElement!.setAttribute('data-between', '')
    if (!board) return
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = board
    const across = scrollWidth - clientWidth
    const down = scrollHeight - clientHeight
    // It stays as large if it can, or the browser would have to lay it out twice.
    const beyond = (this.beyond =
      before >= Math.max(across, down)
        ? before
        : SPARE + Math.max(across, down))
    board.dataset.beyond = String(beyond)
    board.style.setProperty('--beyond', beyond + 'px')
    for (const [i, name] of CUTS.entries())
      board.style.setProperty(name, this.cut[i] + 'px')
  }

  // These two are asked for in the middle of the turn. So they only read what stays
  // the same while the page is moved, or it would be measured anew in each picture.
  private measured() {
    return this.parts.flatMap((el) => [el.offsetWidth, el.offsetHeight])
  }
  private scroll() {
    const { scrollLeft = 0, scrollTop = 0 } = this.board ?? {}
    return [scrollLeft, scrollTop]
  }

  /** Whether something came, went or grew on the board since it was measured. */
  hasGrown() {
    return this.measured().some((n, i) => Math.abs(n - this.sizes[i]) > 1)
  }

  /** Whether it was moved since. Chrome still adds the last of a glide. */
  hasSlid() {
    return this.scroll().some((n, i) => Math.abs(n - this.scrolled[i]) >= 1)
  }

  /**
   * The page is an ordinary one again, unless it is only measured `anew`. When the
   * reader gets to it, a phone may not have drawn the tab at the foot yet, so that of
   * the turn stays until then.
   */
  close(anew = false, isThere = false) {
    const { page, board } = this
    const stage = page.parentElement!
    stage.removeAttribute('data-between')
    page.style.transform = ''
    stage.toggleAttribute('data-landed', isThere)
    land(isThere ? LANDS : 0, () => stage.removeAttribute('data-landed'))
    if (!board) return
    delete board.dataset.beyond
    for (const name of ['--beyond', ...CUTS]) board.style.removeProperty(name)
    if (!anew) board.style.removeProperty('overflow')
  }

  /** Moves the page across and down, as large as `near`. */
  move([across, down]: number[], near: number) {
    this.page.style.transform = `scale(${near}) translate(${across}px, ${down}px)`
  }
}
