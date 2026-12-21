import { Component, createRef, type ReactNode } from 'react'

type Props = { page: number; children: ReactNode }

// Capture the ink before React replaces it. The live page underneath stays
// interactive and retains focus. Only a disposable, inert impression turns.
export class TurningPage extends Component<Props> {
  private sheet = createRef<HTMLDivElement>()
  private outgoing: HTMLElement | null = null
  private turn: Animation | null = null

  getSnapshotBeforeUpdate(prev: Props) {
    const el = this.sheet.current
    if (
      !el ||
      !prev.page ||
      !this.props.page ||
      prev.page === this.props.page ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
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
    return copy
  }
  componentDidUpdate(prev: Props, _state: unknown, copy: HTMLElement | null) {
    const sheet = this.sheet.current
    if (!copy || !sheet) return
    this.turn?.cancel()
    this.outgoing?.remove()
    const frame = document.createElement('div')
    frame.className = 'turning-paper'
    this.outgoing = frame
    const curl = document.createElement('i')
    frame.append(copy, curl)
    sheet.after(frame)
    const forward = prev.page < this.props.page
    const front = forward ? copy : sheet
    if (!forward) frame.classList.add('reverse')
    const timing = {
      duration: 440,
      easing: 'cubic-bezier(.32,.08,.23,1)',
      direction: forward ? ('normal' as const) : ('reverse' as const),
    }
    const positions = Array.from({ length: 21 }, (_, i) => i / 20)
    const turn = front.animate(
      positions.map((p) => {
        const arch = Math.sin(Math.PI * p)
        return {
          transformOrigin: 'left center',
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
      }),
      timing,
    )
    this.turn = turn
    curl.animate(
      positions.map((p) => {
        const radius = 0.22 * Math.sin(Math.PI * p)
        return {
          left: 100 * (1 - p - radius) + '%',
          width: 125 * radius + '%',
          opacity: Math.min(1, radius * 60),
        }
      }),
      timing,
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
