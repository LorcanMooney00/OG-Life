import { Drag } from './drag'
import { dropPress } from './dropPress'
import { isPageLarger } from './largerPage'
import type { Mover } from './mover'
import { onSlip, type IsElsewhere } from './onSlip'
import { Pinch } from './pinch'
import type { Point } from './rest'

/** How far a finger goes before it moves anything. */
export const FIRM = 10
/** One that rests so near to the side of the screen, by less than half its own width, may
 * only hold the phone. So it doesn't count until it goes somewhere, unless it came together
 * with the other one. */
const SIDE = 24
const TOGETHER = 300
/** Fingers never leave at the same moment. What the last one does so soon after the other
 * has left is not meant. */
const LEAVES = 120

type Finger = {
  id: number
  from: Point
  came: number
  spot: Point
  /** What it presses beside the view, until it has a part in moving that. */
  presses?: EventTarget
}

const spotOf = (touch: Touch): Point => [touch.clientX, touch.clientY]
export const isAtSide = ([x]: Point) => x < SIDE || x > innerWidth - SIDE
const isGone = ({ from, spot }: Finger) =>
  Math.hypot(spot[0] - from[0], spot[1] - from[1]) >= FIRM
/** All but those that have just come or left: Safari may still count one of them. */
function othersOf({ touches, changedTouches }: TouchEvent) {
  const changed = Array.from(changedTouches, ({ identifier }) => identifier)
  return Array.from(touches).filter((one) => !changed.includes(one.identifier))
}

/**
 * What several fingers do: two of them move the board or the shelf, and make it larger and
 * smaller. One alone is up to whoever calls this, until another one comes. Then these
 * `take` it from there and have it until the last of them has left. One of the two may be
 * beside the board: a thumb is soon on the tab at the foot of a phone.
 */
export function byFingers(
  view: HTMLElement,
  mover: Pick<Mover, 'hold' | 'drag' | 'pinch' | 'letGo' | 'at' | 'scale'>,
  take: () => void,
  isElsewhere: IsElsewhere = onSlip,
) {
  /** Those that count, two at the most, and those that only hold the phone. */
  let fingers: Finger[] = []
  let resting: Finger[] = []
  let hand: Drag | Pinch | undefined
  let over = new AbortController()

  /** Takes it for those that count by now, from where they are. */
  function begin(at: number) {
    // Beside it they only press something, unless another one is on it.
    if (fingers.every(({ presses }) => presses)) return
    const [first, second] = fingers.map(({ spot }) => spot)
    take()
    mover.hold(!!second)
    for (const finger of fingers) {
      const lost = new PointerEvent('pointercancel', { bubbles: true })
      finger.presses?.dispatchEvent(lost)
      finger.presses = undefined
    }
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
    const { identifier: id, target } = touch
    const spot = spotOf(touch)
    const presses = view.contains(target as Node) ? undefined : target
    const finger: Finger = { id, from: spot, came: at, spot, presses }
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
    if (isElsewhere(e.target as Element)) return
    // They make that smaller again, which is up to the browser.
    if (!isAlone && isPageLarger()) {
      take()
      forget()
      return mover.letGo([0, 0])
    }
    see(othersOf(e))
    const last = fingers.at(-1)
    for (const touch of Array.from(e.changedTouches)) come(touch, at)
    if (isAlone) return
    // The window hears of a finger, unless the row that it came down on has left the page
    // since. Then only that row does.
    const on = { signal: over.signal, capture: true, passive: false }
    for (const one of [window, ...touches.map(({ target }) => target)])
      for (const type of ['touchmove', 'touchend', 'touchcancel'])
        one.addEventListener(type, follow, on)
    if (fingers.at(-1) !== last) begin(at)
    // Or the browser would do something of its own with them.
    const isOurs = hand || view.contains(e.target as Node)
    if (isOurs && e.cancelable) e.preventDefault()
  }

  function follow(event: Event) {
    const e = event as TouchEvent
    const { timeStamp: at } = e
    const before = fingers.length
    const isMove = e.type === 'touchmove'
    const isNew = see(isMove ? Array.from(e.touches) : othersOf(e))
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
  const first = { signal, capture: true, passive: false }
  window.addEventListener('touchstart', start, first)
  for (const type of ['blur', 'visibilitychange'])
    window.addEventListener(type, forget, { signal })
  return {
    /** Whether they have it. */
    have: () => !!hand,
    stop() {
      forget()
      life.abort()
    },
  }
}
