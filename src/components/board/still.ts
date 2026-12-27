import { scaleOf } from '../../scene/bookcase'
import { eyeAt } from '../../scene/renderer'
import { HUNG, lensFor } from '../../scene/walk'
import { REACH, seenThere } from '../../scene/whiteboard/opposite'
import { OUT } from '../../scene/whiteboard/shapes'
import { followMover, placeOf } from './glide'
import type { Place } from './place'
import { beyond } from './stillBeyond'

/** How far before the board its pens lie. */
export const PENS = 24

/** How far before the board the reader stands who sees it that many times as large. */
const farFrom = (width: number, height: number, size: number) =>
  (eyeAt(width, height) * lensFor(size)) / size

/**
 * Where the pictures go on a screen of that size, for each of them to be where the scene
 * draws the same. As in the room, the wall goes past a little slower than the board, and
 * the pens a little faster: they look smaller and larger, around the middle of the screen.
 * That is also how it is for a reader who has the board larger, as somebody who is closer
 * to it. So all of them are laid out as at its usual size, with the same in the middle.
 */
export function stillAt(
  { spot, zoom, scale, pens }: Place,
  [width, height]: [number, number],
) {
  const { k } = scaleOf(width, height)
  const size = scale * zoom
  const far = farFrom(width, height, size)
  const seen = (before: number) => size / (1 - before / far)
  const px = (n?: number) => (n === undefined ? '' : n + 'px')
  const [x, y] = [width / 2, height / 2]
  const [left, top] = [x + (spot.left - x) / zoom, y + (spot.top - y) / zoom]
  const is = seen(-HUNG * k)
  /** The board as it is seen on the wall. */
  const wall = {
    ...{ left: x + (left - x) * is, top: y + (top - y) * is },
    right: x + (left + spot.width - x) * is,
    foot: y + (top + spot.height - y) * is,
  }
  return {
    ...{ left: px(left), top: px(top) },
    ...{ wide: px(spot.width), high: px(spot.height) },
    /** The middle of the screen, from the corner of the board. */
    middle: px(x - left) + ' ' + px(y - top),
    /** How long something in the room is here that measures 1. */
    m: px(k),
    /** How large each of them looks. */
    'wall-is': is + '',
    'board-is': size + '',
    'pens-are': seen(PENS) + '',
    ...{ blue: px(pens.blue), green: px(pens.green), black: px(pens.black) },
    ...{ 'wall-left': px(wall.left), 'wall-top': px(wall.top) },
    ...beyond({ ...wall, is, k }, zoom, [width, height]),
  }
}

/**
 * Where one sees the other side of the room in the laminate, for a reader at that place. The
 * picture of it is so wide, and its middle and its upper edge are that far from those of the
 * board. This, too, is as at its usual size.
 */
export function mirrorAt(
  { spot, zoom, scale }: Place,
  [width, height]: [number, number],
) {
  const { k } = scaleOf(width, height)
  const is = seenThere(k, farFrom(width, height, scale * zoom))
  /** What of the board is in the middle of the screen. */
  const across = (width / 2 - spot.left) / zoom - spot.width / 2
  const down = (height / 2 - spot.top) / zoom + OUT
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
  const follow = () => {
    // By then the scene has drawn the same over them, see `still.css`.
    if (stage.matches('[data-drawn]:not([data-still-there])'))
      return void (mirrored = '')
    const place = placeOf()
    room.toggleAttribute('data-hung', !!place)
    if (!place) return
    const screen: [number, number] = [stage.clientWidth, stage.clientHeight]
    const at = stillAt(place, screen)
    room.toggleAttribute('data-beyond', +at.faded > 0)
    const { width, height } = place.spot
    const now = [...screen, width, height].join()
    const mirror = now !== mirrored && mirrorAt(place, screen)
    mirrored = now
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
