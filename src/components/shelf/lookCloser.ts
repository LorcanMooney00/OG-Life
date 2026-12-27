import { byHands } from '../../lib/hands/byHands'
import { byTrackpad } from '../../lib/hands/byTrackpad'
import { byWheel } from '../../lib/hands/byWheel'
import { isByHand } from '../../lib/hands/dropPress'
import { isSize, sizeBy, SLOWLY, wayOf } from '../../lib/hands/keys'
import { letPageShrink } from '../../lib/hands/largerPage'
import { ignoreSecondTap } from '../../lib/onePress'
import type { Way } from '../../scene/gaze'
import type { ShelfScene } from '../../scene/library'
import { lookAround } from './lookAround'
import { ShelfMover } from './shelfMover'

/** What has a use of its own for a key: a button that has the focus is pressed with it. */
const PRESSED = 'button, a, input'
/** The tab at the foot has a drag of its own. */
const TAB = '.hold-notch'
/** Whoever has tapped to come closer is there by then. Many tap twice for that. */
const WALKED = 700
/** What a tap opens, however small it is. */
const BOOKS = '.book-slot > button:first-child, .shelf-album'

const flat = ([across, down]: Way): Way => [
  Math.round(across) + 0,
  Math.round(down) + 0,
]

/**
 * Lets the reader look at the shelves from as near or as far as they like: with two fingers,
 * a trackpad, a wheel while Ctrl or Cmd is held, and with the keys + - 0. They stay however
 * they are left. At their usual size one looks around them as in `lookAround`, and at any
 * other a finger, a wheel and the arrows move them in any direction.
 */
export function lookCloser(
  host: HTMLElement,
  scene: ShelfScene,
  {
    moved,
    arrived,
    turn,
  }: {
    /** Told whenever the shelves move under whatever points at them. */
    moved: () => void
    /** Turns to the board, which one sees beside small ones. */
    turn: () => void
    /** Told which place is looked at from now on, more than any other. */
    arrived: (at: Way) => void
  },
) {
  const { hand, hurry, look, reach, whereIs } = scene
  /** While a page is looked for there is a list over the shelves. */
  const covered = () => !!host.querySelector('.shelf-index')
  const mover = new ShelfMover(host, scene, covered)
  const isFree = () => mover.isFree
  const usual = lookAround(host, {
    look(way, motion) {
      look(way, motion)
      moved()
    },
    view: scene.at,
    ...{ whereIs, reach, arrived, isFree },
  })

  mover.onShow = moved
  mover.onRest = () => {
    const near = mover.nearly()
    const is = near ? flat(near) : hand.lookedAt()
    // From further away one looks at all of them, and at none of the pictures.
    usual.tell(mover.isSmall ? [0, 0] : is)
    if (!near) return
    mover.letBe()
    hand.begin(near)
    usual.begin(near)
  }
  // They were left like that when the reader turned to the board.
  if (hand.isFree()) mover.halt()

  /** Goes to one of the usual places, at its usual size or `as` large. */
  const go = (way: Way, as?: number) => {
    if (!mover.isFree) return usual.go(way)
    usual.tell(way)
    mover.goToPlace(way, as)
  }
  /** Which place is there, if any, or else what is looked at. */
  const placeAt = (x: number, y: number) => whereIs(x, y) ?? hand.lookedAt()

  /** When somebody last tapped. That may have them walk up to it, and a second tap doesn't
   * stop them on the way. */
  let tapped = -Infinity

  /** Every finger that is down, for none of them to press what it is on any more. */
  const fingers = new Set<number>()
  const hold = () => {
    for (const id of fingers)
      try {
        host.setPointerCapture(id)
      } catch {
        // It has left, and nobody told.
        fingers.delete(id)
      }
  }
  const stops = [
    byHands(host, mover, {
      isElsewhere: covered,
      leaves: (down) => !isFree() || !!(down.target as Element).closest(TAB),
      goesOn: (down) => down.timeStamp - tapped < WALKED,
      moves: hold,
      takes() {
        usual.leave()
        // On the way from the board that is a wish to be there.
        hurry()
        hold()
      },
    }),
    byWheel(host, mover, () => !isFree() || covered()),
    byTrackpad(host, mover, { isElsewhere: covered, withCmd: true }),
    letPageShrink(host),
  ]

  const off = new AbortController()
  const { signal } = off
  const on = { capture: true, signal }
  const count = (e: PointerEvent) => {
    // Nobody told that the ones before have left.
    if (e.isPrimary) fingers.clear()
    if (e.type === 'pointerdown') fingers.add(e.pointerId)
    else fingers.delete(e.pointerId)
  }
  for (const type of ['pointerdown', 'pointerup', 'pointercancel'] as const)
    host.addEventListener(type, count, on)

  /** Whether the press that goes on now is on the board beside the shelves, or on small
   * shelves away from a book. It goes there then, or walks up to what it is on, and presses
   * nothing. */
  let isBeside = false
  let isFar = false
  const isShelf = (e: Event) =>
    isFree() && !covered() && !(e.target as Element).closest(TAB)
  const isSmall = (e: Event) =>
    isShelf(e) && mover.isSmall && !(e.target as Element).closest(BOOKS)
  const isBoard = (e: MouseEvent) =>
    isShelf(e) && hand.isOnBoard([e.clientX, e.clientY])
  const press = (e: PointerEvent) => {
    isBeside = isByHand(e) && isBoard(e)
    isFar = isBeside || (isByHand(e) && isSmall(e))
  }
  const drop = (e: MouseEvent) => {
    tapped = e.timeStamp
    if (!isFar || !e.detail || e.button) return
    isFar = false
    e.preventDefault()
    e.stopPropagation()
    // Or it would open the book that comes to stand there, or press what is on the board.
    ignoreSecondTap(e)
    if (isBeside) turn()
    else go(placeAt(e.clientX, e.clientY))
  }
  /** The mouse shows what a click does there. */
  const show = (e: PointerEvent) => {
    host.toggleAttribute('data-small', isSmall(e))
    host.toggleAttribute('data-free', isFree())
    host.toggleAttribute('data-whiteboard', isBoard(e))
  }
  host.addEventListener('pointerdown', press, on)
  host.addEventListener('click', drop, on)
  host.addEventListener('pointermove', show, on)

  const key = (e: KeyboardEvent) => {
    if (e.defaultPrevented || covered()) return
    if (isSize(e)) {
      e.preventDefault()
      const come = () => isFree() && go(hand.lookedAt())
      const { enlarge } = mover
      return sizeBy(e, host.getBoundingClientRect(), {
        enlarge: enlarge.bind(mover),
        come,
      })
    }
    const isPress = e.key === ' ' && (e.target as Element).closest?.(PRESSED)
    if (!isFree() || isPress) return
    const way = wayOf(e, [host.clientWidth, host.clientHeight], true)
    if (!way) return
    e.preventDefault()
    mover.push(way, SLOWLY)
  }
  window.addEventListener('keydown', key, { signal })

  return {
    go,
    isFree,
    /** Everything on the shelves has another place, as once a phone is turned round. */
    arranged() {
      if (!isFree()) return
      mover.letBe()
      mover.halt()
    },
    /** Looks at whatever was tapped, unless that is what is looked at. A larger shelf stays
     * that large for it. */
    tapped(x: number, y: number) {
      if (!isFree()) return usual.tapped(x, y)
      const there = placeAt(x, y)
      if (there.join() === usual.told().join()) return false
      go(there, mover.zoom)
      return true
    },
    stop() {
      usual.stop()
      off.abort()
      for (const stop of stops) stop()
      mover.stop()
    },
  }
}
