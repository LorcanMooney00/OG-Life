import type { Mover } from './mover'

/** Turned again so soon, it goes on from where it was going. */
const GOES_ON = 250
/** One click of a wheel, for a browser that counts in lines. */
const LINE = 33

/** Whether it is a wheel, that only goes one way, and not a trackpad. */
const isWheel = (e: WheelEvent & { wheelDeltaY?: number }) =>
  !e.deltaX &&
  // Browsers count a trackpad three times in the older of these two.
  (e.deltaMode > 0 || Math.abs(e.wheelDeltaY ?? 0) !== 3 * Math.abs(e.deltaY))

/**
 * Where there is nothing above or below, a plain mouse wheel moves the board sideways.
 * `done` is told when it has.
 */
export function wheelAcross(view: HTMLElement, mover: Mover, done: () => void) {
  let to = 0
  let last = 0
  let quiet = 0
  const turn = (e: WheelEvent) => {
    // A slip on top scrolls by itself.
    if ((e.target as Element).closest('dialog')) return
    const [across, down] = mover.end()
    if (down > 1 || !across || e.ctrlKey || e.shiftKey || !isWheel(e)) return
    e.preventDefault()
    if (e.timeStamp - last > GOES_ON) to = mover.at[0]
    last = e.timeStamp
    to = Math.max(0, Math.min(across, to + e.deltaY * (e.deltaMode ? LINE : 1)))
    mover.glide([to, mover.at[1]])
    clearTimeout(quiet)
    quiet = window.setTimeout(done, GOES_ON * 2)
  }
  view.addEventListener('wheel', turn, { passive: false })
  return () => {
    clearTimeout(quiet)
    view.removeEventListener('wheel', turn)
  }
}
