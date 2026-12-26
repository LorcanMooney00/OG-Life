import { animateBooks } from '../lib/bookAnimation'
import { heavy } from '../lib/heavy'
import { Component, createRef, type ReactNode } from 'react'

type Props = {
  page: number
  /** This page is there at once, without a turn. */
  still?: boolean
  children: ReactNode
}
type Outgoing = { copy: HTMLElement; scrolled: number }

const scrollerOf = (el: Element) => el.closest('.app-scroll')!

// Capture the ink before React replaces it. The live page underneath stays
// interactive. Only a disposable, inert impression turns.
export class TurningPage extends Component<Props> {
  private sheet = createRef<HTMLDivElement>()
  private outgoing: HTMLElement | null = null
  private turn: Animation | null = null

  getSnapshotBeforeUpdate(prev: Props): Outgoing | null {
    const el = this.sheet.current
    if (
      !el ||
      this.props.still ||
      !Number.isFinite(prev.page) ||
      !Number.isFinite(this.props.page) ||
      prev.page === this.props.page ||
      !animateBooks()
    )
      return null
    const copy = el.cloneNode(true) as HTMLElement
    copy.inert = true
    copy.setAttribute('aria-hidden', 'true')
    copy
      .querySelectorAll('dialog,[id]')
      .forEach((node) =>
        node.tagName === 'DIALOG' ? node.remove() : node.removeAttribute('id'),
      )
    return { copy, scrolled: scrollerOf(el).scrollTop }
  }
  componentDidUpdate(prev: Props, _state: unknown, left: Outgoing | null) {
    // Whoever opens the next page at another place does so first, unturned.
    if (left) queueMicrotask(() => this.turnFrom(prev.page, left))
  }
  private turnFrom(last: number, { copy, scrolled }: Outgoing) {
    const sheet = this.sheet.current
    if (!sheet) return
    this.turn?.cancel()
    this.outgoing?.remove()
    const frame = document.createElement('div')
    frame.className = 'turning-paper'
    this.outgoing = frame
    const curl = document.createElement('i')
    frame.append(copy, curl)
    heavy('page', () => frame.isConnected)
    sheet.after(frame)
    // Line the turning sheets up with the pattern on the page behind them.
    const page = sheet.closest('.workspace')?.getBoundingClientRect()
    const at = sheet.getBoundingClientRect()
    if (page)
      sheet.parentElement!.style.setProperty(
        '--paper-from',
        `${page.left - at.left}px ${page.top - at.top}px`,
      )
    // The next page may begin somewhere else. The old one stays under the eyes.
    const view = scrollerOf(sheet)
    copy.style.marginTop = view.scrollTop - scrolled + 'px'
    const forward = last < this.props.page
    const front = forward ? copy : sheet
    const { top, height } = view.getBoundingClientRect()
    const middle = top + height / 2 - front.getBoundingClientRect().top
    const transformOrigin = `left ${middle}px`
    if (!forward) frame.classList.add('reverse')
    const extra = Math.min(3, Math.round(Math.abs(last - this.props.page)) - 1)
    const stagger = 85
    const timing = {
      duration: 440,
      easing: 'cubic-bezier(.32,.08,.23,1)',
      direction: forward ? ('normal' as const) : ('reverse' as const),
    }
    const positions = Array.from({ length: 21 }, (_, i) => i / 20)
    const mobile = matchMedia('(pointer: coarse), (max-width: 680px)').matches
    // The ink and the curl share one projected edge. Keep even the last
    // frame invertible so Chrome never drops the sheet texture mid-turn.
    const pageWidth = mobile ? sheet.offsetWidth : 0
    const edges = positions.map((p) => {
      const angle = (p * Math.PI) / 2
      return Math.max(
        0.001,
        Math.cos(angle) / (1 + (Math.sin(angle) * pageWidth) / 1200),
      )
    })
    const fold = positions.map((p, i) => {
      const arch = Math.sin(Math.PI * p)
      // A projected fold on phones avoids repainting a changing clip mask.
      if (mobile)
        return {
          transformOrigin,
          transform: `skewY(${-3 * arch}deg) scaleX(${edges[i]})`,
          opacity: p === 1 ? 0 : 1,
        }
      return {
        transformOrigin,
        transform:
          'perspective(1200px) rotateY(' +
          -48 * p +
          'deg) skewY(' +
          -4 * arch +
          'deg) scaleX(' +
          (1 - 0.18 * arch) +
          ')',
        clipPath: 'inset(0 ' + p * 100 + '% 0 0)',
      }
    })
    // Keep the live ink on top when turning back. Going forward, the
    // old ink lifts first and the last ruled sheet reveals the destination.
    const delay = forward ? 0 : extra * stagger
    let turn = front.animate(fold, {
      ...timing,
      delay,
      fill: forward ? 'both' : 'backwards',
    })
    for (let i = 1; i <= extra; i++) {
      const leaf = document.createElement('div')
      leaf.className = 'calendar-leaf ruled'
      if (forward) frame.prepend(leaf)
      else frame.append(leaf)
      const animation = leaf.animate(fold, {
        ...timing,
        delay: (forward ? i : i - 1) * stagger,
        fill: 'both',
      })
      if (forward) turn = animation
    }
    this.turn = turn
    if (forward)
      curl.animate(
        positions.map((p, i) => {
          if (mobile) {
            const width = 0.12 * Math.sin(Math.PI * p)
            return {
              transform: `translateX(${100 * (edges[i] - width)}%) scaleX(${Math.max(0.001, width)})`,
              opacity: Math.min(1, width * 20),
            }
          }
          const radius = 0.22 * Math.sin(Math.PI * p)
          return {
            transform: `translateX(${100 * (1 - p - radius)}%) scaleX(${1.25 * radius})`,
            opacity: Math.min(1, radius * 60),
          }
        }),
        { ...timing, delay },
      )
    const clear = () => {
      frame.remove()
      if (this.outgoing === frame) this.outgoing = null
    }
    void turn.finished.then(clear, clear)
  }
  componentWillUnmount() {
    this.turn?.cancel()
    this.outgoing?.remove()
  }
  render() {
    return (
      <div className="leaf-stack">
        <div className="leaf-ink" ref={this.sheet}>
          {this.props.children}
        </div>
      </div>
    )
  }
}
