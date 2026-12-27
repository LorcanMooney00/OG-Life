import { byHands } from '../../lib/hands/byHands'
import { byTrackpad } from '../../lib/hands/byTrackpad'
import { byWheel } from '../../lib/hands/byWheel'
import { letPageShrink } from '../../lib/hands/largerPage'
import type { Way } from '../../scene/gaze'
import type { ShelfScene } from '../../scene/library'
import { byKeys } from './byKeys'
import { comeCloser } from './comeCloser'
import { keepFingers } from './keepFingers'
import { lookAround } from './lookAround'
import { ShelfMover } from './shelfMover'

/** The tab at the foot has a drag of its own. */
const TAB = '.hold-notch'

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
  mover.turn = turn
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
  // They were left like that when the reader turned to the board, or when the device took
  // the graphics away.
  const [across, down] = scene.goal()
  if (hand.isFree()) mover.halt()
  else if (across || down) usual.go([across, Math.round(down)])

  /** Goes to one of the usual places, at its usual size or `as` large. */
  const go = (way: Way, as?: number) => {
    if (!mover.isFree) return usual.go(way)
    usual.tell(way)
    mover.goToPlace(way, as)
  }
  /** Which place is there, if any, or else what is looked at. */
  const placeAt = (x: number, y: number) => whereIs(x, y) ?? hand.lookedAt()

  const isElsewhere = (on: Element) => covered() || !!on.closest(TAB)
  const fingers = keepFingers(host)
  const closer = comeCloser(host, {
    ...{ isFree, isElsewhere, turn },
    isSmall: () => mover.isSmall,
    isOnBoard: hand.isOnBoard,
    come: ([x, y]) => go(placeAt(x, y)),
  })
  const stops = [
    fingers.stop,
    closer.stop,
    byHands(host, mover, {
      isElsewhere: covered,
      leaves: (down) => !isFree() || isElsewhere(down.target as Element),
      goesOn: closer.isComing,
      moves: fingers.keep,
      takes() {
        usual.leave()
        // On the way from the board that is a wish to be there.
        hurry()
        fingers.keep()
      },
    }),
    byWheel(host, mover, () => !isFree() || covered()),
    byTrackpad(host, mover, { isElsewhere: covered, withCmd: true }),
    letPageShrink(host),
    byKeys(host, mover, {
      isCovered: covered,
      come: () => isFree() && go(hand.lookedAt()),
    }),
  ]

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
      for (const stop of stops) stop()
      mover.stop()
    },
  }
}
