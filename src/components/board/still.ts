import { scaleOf } from '../../scene/bookcase'
import { eyeAt } from '../../scene/renderer'
import { HUNG } from '../../scene/walk'
import { followMover, placeOf } from './glide'
import type { Place } from './place'
import { beyond } from './stillBeyond'

/** How far before the board its pens lie. */
export const PENS = 24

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
  const eye = eyeAt(width, height)
  const seen = (before: number) => 1 / (1 / (scale * zoom) - before / eye)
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
    'board-is': scale * zoom + '',
    'pens-are': seen(PENS) + '',
    ...{ blue: px(pens.blue), green: px(pens.green), black: px(pens.black) },
    ...{ 'wall-left': px(wall.left), 'wall-top': px(wall.top) },
    ...beyond({ ...wall, is, k }, zoom, [width, height]),
  }
}

/** Keeps the pictures in there where they belong for as long as anyone can see them, until
 * what it returns is called. */
export function hangStill(room: HTMLElement) {
  const stage = room.parentElement!
  const follow = () => {
    // By then the scene has drawn the same over them, see `still.css`.
    if (stage.matches('[data-drawn]:not([data-still-there])')) return
    const place = placeOf()
    room.toggleAttribute('data-hung', !!place)
    if (!place) return
    const at = stillAt(place, [stage.clientWidth, stage.clientHeight])
    room.toggleAttribute('data-beyond', +at.faded > 0)
    for (const [name, is] of Object.entries(at))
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
