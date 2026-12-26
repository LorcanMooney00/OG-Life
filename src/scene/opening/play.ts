import { clamp } from '../easing'
import type { Renderer } from '../renderer'
import { paintMoment } from './moment'
import type { planShot } from './shot'
import { PACE } from './timeline'

/**
 * Shows the opening of a book from picture to picture, until the page is there. `step`
 * moves whatever else is on the shelf, and `next` asks for the next picture. Returns
 * what ends it at once, or lets it fade.
 */
export function playOpening(
  shot: ReturnType<typeof planShot>,
  renderer: Renderer,
  {
    step,
    next,
    covers,
    ended,
  }: {
    step: (ms: number) => void
    next: (tick: (now: number) => void) => void
    /** Told whether the book still hides the page. */
    covers: (isCovering: boolean) => void
    ended: (gently: boolean) => void
  },
) {
  const { last, turning, end, fade } = shot.times
  const paint = (t: number) => {
    covers(t < last + turning * 0.3)
    paintMoment(shot, t)
    renderer.canvas.style.opacity = String(1 - clamp((t - end) / fade))
  }
  let elapsed = 0
  let before = 0
  const tick = (now: number) => {
    // A long frame while a page loads should not skip part of the turn.
    if (before) {
      const ms = Math.min(40, now - before)
      elapsed += ms / PACE
      step(ms)
      renderer.pace(now - before)
    }
    before = now
    if (elapsed >= end + fade || renderer.lost) return ended(false)
    paint(elapsed)
    next(tick)
  }
  paint(0)
  next(tick)
}
