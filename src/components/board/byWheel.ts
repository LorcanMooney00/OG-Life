import type { Mover } from './mover'
import { both, type Point } from './rest'

/** A line, for a browser that counts in those. A click of its wheel is three. */
const LINE = 33
/** Turned again so soon, it is still the same push. */
const GOES_ON = 250
/** What goes this much more one way than the other goes only that way, as with a finger,
 * and how much of the way so far counts for that with each step. */
const MOSTLY = 2.8
const COUNTS = 0.8
/** How slowly the board follows, as the shelf does: it is almost there after three
 * times as long. */
const SLOWLY = 40

export type Turned = WheelEvent & {
  wheelDeltaX?: number
  wheelDeltaY?: number
}

/** Whether it is a wheel that clicks, which only goes one way, and not a trackpad.
 * Browsers count that three times in the older of these numbers. */
export const hasClicks = (e: Turned) =>
  !(e.deltaX && e.deltaY) &&
  (e.deltaMode > 0 ||
    Math.abs((e.wheelDeltaX ?? 0) + (e.wheelDeltaY ?? 0)) !==
      3 * Math.abs(e.deltaX + e.deltaY))

/**
 * Moves the board with a wheel or a trackpad. A browser would do so on a thread of its
 * own, and the writing would run ahead of the board that is drawn under it.
 */
export function byWheel(view: HTMLElement, mover: Mover) {
  let gone: Point = [0, 0]
  let last = 0
  const turn = (e: Turned) => {
    // With Ctrl it is for `byTrackpad`. A slip on top scrolls by itself.
    if (e.ctrlKey || e.metaKey) return
    if ((e.target as Element).closest('dialog')) return
    e.preventDefault()
    const { deltaX, deltaY, deltaMode, shiftKey, timeStamp } = e
    const unit = deltaMode === 2 ? view.clientHeight : deltaMode ? LINE : 1
    let by: Point = [deltaX * unit, deltaY * unit]
    const isAcross = shiftKey || !mover.isTall
    if (isAcross && !deltaX && hasClicks(e)) by = [by[1], 0]

    if (timeStamp - last > GOES_ON) gone = [0, 0]
    last = timeStamp
    gone = both((i) => gone[i] * COUNTS + Math.abs(by[i]))
    const goes = both((i) => (gone[1 - i] >= MOSTLY * gone[i] ? 0 : by[i]))
    mover.push(goes, SLOWLY)
  }
  view.addEventListener('wheel', turn, { passive: false })
  return () => view.removeEventListener('wheel', turn)
}
