import { Drag } from './drag'
import { dropPress } from './dropPress'
import { isPageLarger } from './largerPage'
import type { Mover } from './mover'
import { Pinch } from './pinch'
import type { Point } from './rest'

/** How far a finger goes before it moves the board. */
export const FIRM = 10
/** One that rests so near to the side of the screen may only hold the phone. So it doesn't
 * count until it goes somewhere, unless it came together with the other one. */
const SIDE = 24
const TOGETHER = 300
/** Fingers never leave at the same moment. What the last one does so soon after the other
 * has left is not meant. */
const LEAVES = 120

type Finger = {
  id: number
  /** What it came down on, which is told where it goes. */
  on: EventTarget
  from: Point
  came: number
  spot: Point
}

const spotOf = (touch: Touch): Point => [touch.clientX, touch.clientY]
const isAtSide = ([x]: Point) => x < SIDE || x > innerWidth - SIDE
const isGone = ({ from, spot }: Finger) =>
  Math.hypot(spot[0] - from[0], spot[1] - from[1]) >= FIRM

/**
 * What several fingers do on the board: two of them move it, and make it larger and
 * smaller. One alone is up to `lookOver`, until another one comes. Then these `take` the
 * board from there and have it until the last of them has left.
 */
export function byFingers(view: HTMLElement, mover: Mover, take: () => void) {
  /** Those that count, two at the most, and those that only hold the phone. */
  let fingers: Finger[] = []
  let resting: Finger[] = []
  let hand: Drag | Pinch | undefined
  let over = new AbortController()

  /** Takes the board for those that count by now, from where they are. */
  function begin(at: number) {
    const [first, second] = fingers.map(({ spot }) => spot)
    take()
    mover.hold()
    dropPress()
    hand = second
      ? new Pinch(mover, [first, second])
      : new Drag(view, mover, first, { from: at, firm: FIRM })
  }
  /** Nobody is there any more, whether anyone told or not. */
  function forget() {
    hand?.leave(0, true)
    hand = undefined
    fingers = []
    resting = []
    over.abort()
    over = new AbortController()
  }

  /** Looks where they are by now, and says whether that is any different. */
  function see(touches: Touch[]) {
    let isNew = false
    const isThere = (finger: Finger) => {
      const touch = touches.find(({ identifier }) => identifier === finger.id)
      const now = touch && spotOf(touch)
      isNew ||= !now || now.some((n, i) => n !== finger.spot[i])
      if (now) finger.spot = now
      return !!now
    }
    fingers = fingers.filter(isThere)
    resting = resting.filter(isThere)
    return isNew
  }

  /** One more has come, and a third one changes nothing. */
  function come(touch: Touch, at: number) {
    const { identifier: id, target: on } = touch
    const spot = spotOf(touch)
    const finger = { id, on, from: spot, came: at, spot }
    const [first] = fingers
    const isLater = first && at - first.came > TOGETHER
    if (isLater && isAtSide(spot)) resting.push(finger)
    else if (fingers.length < 2) {
      if (isLater && isAtSide(first.from) && !isGone(first))
        resting.push(fingers.pop()!)
      fingers.push(finger)
    }
  }

  function start(e: TouchEvent) {
    const { timeStamp: at } = e
    const touches = Array.from(e.touches)
    const isAlone = touches.length === 1
    if (isAlone) forget()
    if ((e.target as Element).closest('dialog')) return
    // They make that smaller again, which is up to the browser.
    if (!isAlone && isPageLarger()) {
      take()
      forget()
      return mover.letGo([0, 0])
    }
    const newly = Array.from(e.changedTouches)
    const isNew = ({ identifier: id }: Touch) =>
      newly.some(({ identifier }) => identifier === id)
    see(touches.filter((touch) => !isNew(touch)))
    const last = fingers.at(-1)
    for (const touch of newly) come(touch, at)
    if (isAlone) return
    if (e.cancelable) e.preventDefault()
    // A row that has left the board in the meantime is still told, but nothing around
    // that is. The window hears of all others, whatever they are told through.
    const on = { signal: over.signal, capture: true, passive: false }
    for (const { on: one } of [...fingers, ...resting, { on: window }])
      for (const type of ['touchmove', 'touchend', 'touchcancel'])
        one.addEventListener(type, follow, on)
    if (fingers.at(-1) !== last) begin(at)
  }

  function follow(event: Event) {
    const e = event as TouchEvent
    const { timeStamp: at } = e
    const before = fingers.length
    const isNew = see(Array.from(e.touches))
    const waking = resting.find(isGone)
    if (waking) {
      resting = resting.filter((finger) => finger !== waking)
      if (fingers.length < 2) {
        fingers.push(waking)
        return begin(at)
      }
    }
    if (!hand) return
    if (e.cancelable) e.preventDefault()
    // It comes more than once, and tells of all of them each time.
    if (!isNew) return
    if (!fingers.length) {
      hand.leave(at, e.type === 'touchcancel')
      hand = undefined
      if (!resting.length) forget()
    } else if (fingers.length < before) begin(at + LEAVES)
    else
      hand.move(
        fingers.map(({ spot }) => spot),
        at,
      )
  }

  const life = new AbortController()
  const { signal } = life
  view.addEventListener('touchstart', start, { signal, passive: false })
  for (const type of ['blur', 'visibilitychange'])
    window.addEventListener(type, forget, { signal })
  return {
    /** Whether they have the board. */
    have: () => !!hand,
    stop() {
      forget()
      life.abort()
    },
  }
}
