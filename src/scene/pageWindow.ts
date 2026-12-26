import { layEnamel } from './standPictures'
import type { Spot } from './walk'

/** What it may show around the board, should that grow in the meantime. */
const SPARE = 600
/** How far the surface of the board goes on behind the tray. */
const TUCKED = 20
/** The picture of the tray is empty for so much at its foot, and the frame at the
 * sides goes on behind it. */
const EMPTY = 3
/** For so many pictures the board stays cut off at its tray after the turn. */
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
 * The page is a window onto the board, which can be much wider than a screen. While
 * the reader steps back it is open to all of that. What a long board has further up
 * or down stays behind the frame and the tray, as at rest: all of it would be more
 * than a phone has the memory to draw. The scroller only gets larger on all sides, so
 * it stays where it is scrolled to, and from frame to frame nothing changes that has
 * to be laid out again.
 */
export class PageWindow {
  /** Where on the page the board is, as far up and down as one sees of it at rest. */
  readonly spot: Spot
  /** What there is of the page below the tray. */
  readonly under: number = 0
  /** How far down the board its stand holds it. */
  readonly hung: number = 0
  /** The shadow that the board has on the wall. */
  readonly shadow: string = ''
  /** Where on the page the middle of its writing begins. */
  readonly middle: number = 0
  /** What has another size when something comes, goes or grows on the board, or
   * above it on the page. */
  readonly parts: HTMLElement[] = []
  private sizes: number[]
  private stood: number[]
  private page: HTMLElement
  private board: HTMLElement | null
  private top: HTMLElement | null
  private tray: HTMLElement | null
  private shine: HTMLElement | null
  private surface: HTMLElement | null
  private light: Spot
  private columns: HTMLElement[]

  /** How much larger the scroller is on each side while the window is open. */
  readonly beyond: number = 0

  /** `before` is how far it was open until now, if it is only measured anew. */
  constructor(page: HTMLElement, before = 0) {
    landed()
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
    this.stood = this.standing()
    const { x, y } = page.getBoundingClientRect()
    const spotOf = (el: HTMLElement | null) => {
      const { left, top, width, height } = (el ?? page).getBoundingClientRect()
      return { left: left - x, top: top - y, width, height }
    }
    const whole = spotOf(find('.whiteboard'))
    const view = spotOf(board)
    const surface = spotOf(this.surface)
    this.light = spotOf(this.shine)
    this.columns = [...page.querySelectorAll<HTMLElement>('.board-column')]
    this.parts = [board, find('.whiteboard'), ...this.columns].filter(
      (el) => !!el,
    )
    this.sizes = this.measured()
    this.middle = spotOf(find('[data-side="middle"]')).left
    const held = this.columns.map((column) => {
      const { top } = column.parentElement!.getBoundingClientRect()
      const { paddingTop } = getComputedStyle(column.parentElement!)
      return column.getBoundingClientRect().top - top - parseFloat(paddingTop)
    })
    const side = find('.whiteboard-side')
    let hung = 0
    if (board && this.tray && side) {
      const tray = spotOf(this.tray)
      const wall = find('.whiteboard-wall')!
      this.shadow = getComputedStyle(wall, '::before').boxShadow
      this.under = view.top + view.height - tray.top - tray.height
      hung = parseFloat(getComputedStyle(side, '::before').height)
    }
    const top = Math.max(whole.top, view.top)
    const end = Math.min(
      whole.top + whole.height - this.under,
      view.top + view.height - this.under,
    )
    this.spot = { ...whole, top, height: end - top }
    this.hung = view.top + hung - top
    this.columns.forEach(({ style }, i) =>
      style.setProperty('--held', held[i] + 'px'),
    )
    page.parentElement!.setAttribute('data-between', '')
    if (!board) return
    const across = board.scrollWidth - board.clientWidth
    // It stays as large if it can, or the browser would have to lay it out twice.
    const beyond = (this.beyond =
      before >= Math.max(board.scrollLeft, across - board.scrollLeft)
        ? before
        : SPARE + Math.max(across, board.scrollHeight - board.clientHeight))
    board.dataset.beyond = String(beyond)
    board.style.setProperty('--beyond', beyond + 'px')
    board.style.setProperty('--under', this.under + 'px')
    board.style.setProperty('--tucked', this.under + TUCKED + 'px')
    // The frame and the tray are where they are at rest, and so is what goes on
    // behind them.
    const above = top - whole.top
    const below = whole.top + whole.height - this.under - end
    if (this.top) this.top.style.transform = `translateY(${above}px)`
    if (this.tray) this.tray.style.transform = `translateY(${-below}px)`
    const past = surface.top + surface.height + TUCKED - end
    if (this.surface && past > 0)
      this.surface.style.clipPath = `inset(0 -60px ${past}px)`
    if (above || below)
      board.style.clipPath = `inset(${beyond}px 0 ${beyond + this.under + EMPTY}px)`
    this.light.top = above
    if (this.shine && !this.shine.childElementCount) layEnamel(this.shine)
  }

  private measured() {
    return this.parts.flatMap((el) => {
      const more = el === this.board ? 2 * this.beyond : 0
      return [el.offsetWidth - more, el.offsetHeight - more]
    })
  }

  /** Where the board is scrolled to, and how far down the page it begins. */
  private standing() {
    const { page, board, beyond } = this
    if (!board) return []
    const { top, width } = page.getBoundingClientRect()
    const down = board.getBoundingClientRect().top - top
    const { scrollLeft, scrollTop } = board
    return [scrollLeft, scrollTop, (down * page.offsetWidth) / width + beyond]
  }

  /** Whether something came, went or grew on the board since it was measured. */
  hasGrown() {
    return this.measured().some((n, i) => Math.abs(n - this.sizes[i]) > 1)
  }

  /** Whether it was moved since. Chrome still adds the last of a glide, and a page
   * that was pulled down goes back up once it is refreshed. */
  hasSlid() {
    return this.standing().some((n, i) => Math.abs(n - this.stood[i]) >= 1)
  }

  /**
   * The page is an ordinary one again, unless it is only measured `anew`. When the
   * reader gets to it, a phone may not have drawn yet what covers a long board below
   * the tray at rest, nor the tab at the foot. What did so on the way stays until then.
   */
  close(anew = false, isThere = false) {
    const { page, board, top, tray, shine, surface } = this
    const stage = page.parentElement!
    stage.removeAttribute('data-between')
    page.style.transform = ''
    for (const el of [top, tray, shine]) if (el) el.style.transform = ''
    stage.toggleAttribute('data-landed', isThere)
    land(isThere ? LANDS : 0, () => {
      stage.removeAttribute('data-landed')
      board?.style.removeProperty('--tucked')
      if (surface) surface.style.clipPath = ''
      if (!anew) shine?.replaceChildren()
    })
    for (const { style } of this.columns) style.removeProperty('--held')
    if (!board) return
    delete board.dataset.beyond
    for (const name of [
      '--beyond',
      '--under',
      'clip-path',
      ...(anew ? [] : ['overflow', 'scroll-snap-type']),
    ])
      board.style.removeProperty(name)
    if (anew) return
    // Chrome straightens it by itself, and Safari only once it is moved at all.
    board.scrollTo({ left: board.scrollLeft + 1, behavior: 'instant' })
  }

  /** Moves the page across and down, as large as `near`. */
  move([across, down]: number[], near: number, width: number) {
    const { page, shine, spot, light } = this
    page.style.transform = `scale(${near}) translate(${across}px, ${down}px)`
    if (!shine) return
    // The light is on all of the board that is in sight, and never on less.
    const seenFrom = width / 2 - width / 2 / near - across
    const left = Math.min(light.left, Math.max(spot.left, seenFrom))
    const right = Math.max(
      light.left + light.width,
      Math.min(spot.left + spot.width, seenFrom + width / near),
    )
    const wide = (right - left) / light.width
    shine.style.transform = `translate(${left - spot.left}px, ${light.top}px) scale(${wide}, 1)`
  }
}
