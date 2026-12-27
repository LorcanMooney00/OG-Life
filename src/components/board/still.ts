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
  const left = width / 2 + (spot.left - width / 2) / zoom
  const top = height / 2 + (spot.top - height / 2) / zoom
  const is = seen(-HUNG * k)
  /** The board as it is seen on the wall. */
  const [x, y] = [width / 2, height / 2]
  const wall = {
    ...{ left: x + (left - x) * is, top: y + (top - y) * is },
    right: x + (left + spot.width - x) * is,
    foot: y + (top + spot.height - y) * is,
  }
  const { isBeyond, at } = beyond({ ...wall, is, k }, zoom, [width, height])
  return {
    isBeyond,
    at: {
      ...{ left: px(left), top: px(top) },
      ...{ wide: px(spot.width), high: px(spot.height) },
      /** The middle of the screen, from the corner of the board. */
      middle: px(width / 2 - left) + ' ' + px(height / 2 - top),
      /** How long something in the room is here that measures 1. */
      m: px(k),
      /** How large each of them looks. */
      'wall-is': is + '',
      'board-is': scale * zoom + '',
      'pens-are': seen(PENS) + '',
      ...{ blue: px(pens.blue), green: px(pens.green), black: px(pens.black) },
      ...{ 'wall-left': px(wall.left), 'wall-top': px(wall.top) },
      ...at,
    },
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
    const size: [number, number] = [stage.clientWidth, stage.clientHeight]
    const { isBeyond, at } = stillAt(place, size)
    room.toggleAttribute('data-beyond', isBeyond)
    room.toggleAttribute('data-smaller', place.zoom < 1)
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
