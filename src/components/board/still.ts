import { poolFor } from '../../scene/room/pool'
import { HUNG } from '../../scene/walk'
import { REACH, seenThere } from '../../scene/whiteboard/opposite'
import { OUT } from '../../scene/whiteboard/shapes'
import { followMover, placeOf } from './glide'
import type { Place } from './place'
import { beyond, CORNER } from './stillBeyond'
import { seenFrom, type Screen } from './stillSeen'

/** How far before the board its pens lie. */
export const PENS = 24
/** A board that has got another size is in its place on the screen by then, in
 * milliseconds. */
const SETTLES = 300

/**
 * Where the pictures go on a screen of that size, for each of them to be where the scene
 * draws the same. As in the room, the wall goes past a little slower than the board, and
 * the pens a little faster: they look smaller and larger, around the spot that is straight
 * ahead of the reader. That is also how it is for one who has the board larger, as somebody
 * who is closer to it. So all of them are laid out as at its usual size, around that spot.
 */
export function stillAt(place: Place, screen: Screen) {
  const { spot, zoom, scale, pens } = place
  const { ahead, k, on, seen } = seenFrom(place, screen)
  const px = (n?: number) => (n === undefined ? '' : n + 'px')
  const [x, y] = ahead
  const is = seen(-HUNG * k)
  /** The board as it is seen on the wall. */
  const wall = {
    ...{ left: x - on[0] * is, top: y - on[1] * is },
    right: x + (spot.width - on[0]) * is,
    foot: y + (spot.height - on[1]) * is,
  }
  return {
    ...{ left: px(x - on[0]), top: px(y - on[1]) },
    ...{ wide: px(spot.width), high: px(spot.height) },
    /** The higher it is in the room, the closer its upper rail is to the lamp. */
    tall: spot.height / k / 1000 + '',
    /** That spot, from the corner of the board. */
    middle: on.map(px).join(' '),
    /** How long something in the room is here that measures 1. */
    m: px(k),
    /** How much further from the corner than usual the lamp shines beside a wide board. */
    pool: poolFor(CORNER * k + spot.width, k) / k + '',
    /** How large each of them looks. */
    'wall-is': is + '',
    'board-is': scale * zoom + '',
    'pens-are': seen(PENS) + '',
    ...{ blue: px(pens.blue), green: px(pens.green), black: px(pens.black) },
    ...{ 'wall-left': px(wall.left), 'wall-top': px(wall.top) },
    ...beyond({ ...wall, is, k }, { zoom, ahead, screen }),
  }
}

/**
 * Where one sees the other side of the room in the laminate, for a reader at that place. The
 * picture of it is so wide, and its middle and its upper edge are that far from those of the
 * board. This, too, is as at its usual size.
 */
export function mirrorAt(place: Place, screen: Screen) {
  const { k, off, on } = seenFrom(place, screen)
  const is = seenThere(k, off)
  const across = on[0] - place.spot.width / 2
  const down = on[1] + OUT
  return {
    'mirror-wide': 2 * REACH * k * is + 'px',
    'mirror-across': across * (1 - is) + 'px',
    'mirror-down': down * (1 - is) - REACH * k * is - OUT + 'px',
  }
}

/** Keeps the pictures in there where they belong for as long as anyone can see them, until
 * what it returns is called. */
export function hangStill(room: HTMLElement) {
  const stage = room.parentElement!
  /** What the laminate shows stays where it was at first, while the board is moved. Or all
   * of the board would have to be painted again for each step. */
  let mirrored = ''
  let until = 0
  const follow = () => {
    // By then the scene has drawn the same over them, see `still.css`.
    if (stage.matches('[data-drawn]:not([data-still-there])'))
      return void (mirrored = '')
    const place = placeOf()
    room.toggleAttribute('data-hung', !!place)
    if (!place) return
    const screen: Screen = [stage.clientWidth, stage.clientHeight]
    const at = stillAt(place, screen)
    room.toggleAttribute('data-beyond', +at.faded > 0)
    const { width, height } = place.spot
    const now = [...screen, width, height].join()
    if (now !== mirrored) until = performance.now() + SETTLES
    mirrored = now
    const mirror = performance.now() < until && mirrorAt(place, screen)
    for (const [name, is] of Object.entries({ ...at, ...mirror }))
      room.style.setProperty('--' + name, is)
  }
  follow()
  // They are all there is again once a device has taken the graphics away.
  const watch = new MutationObserver(follow)
  watch.observe(stage, { attributeFilter: ['data-drawn'] })
  const leave = followMover(follow)
  return () => {
    watch.disconnect()
    leave()
  }
}
