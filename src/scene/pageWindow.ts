import type { Spot } from './walk'

/** What it may show around the board, should that grow in the meantime. */
const SPARE = 600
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
  /** Where on the page the board is, wherever the reader has moved it. */
  readonly spot: Spot
  /** The shadows that it has on the wall. */
  readonly shadow: string = ''
  /** How far below it the rail on the wall is. */
  readonly rail: number = 0
  /** Where on the page the middle of its writing begins. */
  readonly middle: number = 0
  /** What has another size when something comes, goes or grows on the board. */
  readonly parts: HTMLElement[]
  private sizes: number[]
  private scrolled: number[]
  private page: HTMLElement
  private board: HTMLElement | null
  /** The wall that the page has around the board. */
  private plaster: HTMLElement | null

  /** How much larger the scroller is on each side while the window is open. */
  readonly beyond: number = 0

  /** `before` is how far it was open until now, if it is only measured anew. */
  constructor(page: HTMLElement, before = 0) {
    landed()
    this.page = page
    const find = (name: string) => page.querySelector<HTMLElement>(name)
    const board = (this.board = find('.board'))
    this.plaster = find('.board-plaster')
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
    this.spot = spotOf(whole)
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
    this.middle = spotOf(find('[data-side="middle"]')).left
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
    board.style.setProperty('--shadow', this.shadow)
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
    const { page, board, plaster } = this
    const stage = page.parentElement!
    stage.removeAttribute('data-between')
    page.style.transform = ''
    stage.toggleAttribute('data-landed', isThere)
    land(isThere ? LANDS : 0, () => stage.removeAttribute('data-landed'))
    plaster?.style.removeProperty('opacity')
    if (!board) return
    delete board.dataset.beyond
    for (const name of ['--beyond', '--shadow', ...(anew ? [] : ['overflow'])])
      board.style.removeProperty(name)
  }

  /** Moves the page across and down, as large as `near`. */
  move([across, down]: number[], near: number) {
    this.page.style.transform = `scale(${near}) translate(${across}px, ${down}px)`
  }

  /** Lets the wall of the page be seen as much as that, over the one of the room. */
  cover(some: number) {
    if (this.plaster) this.plaster.style.opacity = String(some)
  }
}
