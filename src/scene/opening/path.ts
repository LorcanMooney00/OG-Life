import type { Volume } from '../book'
import { mix } from '../easing'
import { apply, place, type Point } from '../geometry'
import { CLOSER } from '../shelf'
import { BOARD, LIP, THICK, type Shot } from './shot'
import type { Progress } from './timeline'

/** The book's shape, from its size on the shelf to the size of the page. */
export function shape(
  { width, height, shelfWidth, shelfThick }: Shot,
  { swing, open, zoom }: Progress,
): Volume {
  return {
    width: mix(shelfWidth, width, swing),
    height,
    thick: mix(shelfThick, THICK, swing),
    open,
    board: BOARD,
    lip: LIP,
    near: Math.sqrt(1 - zoom),
  }
}

/**
 * Where the book is: from its place in the row down to the desk, and then ever
 * closer, until its page is right on top of the real one. With it comes the
 * desk, as `table`, and how far `above` that the book still is.
 */
export function path(shot: Shot, now: Progress, volume: Volume) {
  const { shelf, index, side, vw, k, width, centre } = shot
  const { sized, shelfWidth, away } = shot
  const { behind, pull, swing, slide, open, zoom } = now
  const depth = away * (1 - zoom)
  const drift = Math.min(width * 0.24, 230) * open * (1 - zoom)
  const rest: Point = [
    centre[0] * zoom + drift + (1 - slide) * side * vw * 1.5,
    centre[1] * zoom,
    -depth,
  ]
  const tiltX = -27 * (1 - zoom)
  const tiltZ = 5.5 * (1 - zoom)
  const desk = place(rest, 1, 0, tiltX, tiltZ)
  let model = desk
  if (swing < 1) {
    const from = shelf.standing(index, volume, sized)
    from.position[2] +=
      pull * (shelfWidth * sized * 1.06 + 40 * k) + CLOSER * k * behind
    from.position[1] += pull * 14 * k
    shelf.view().forEach((n, axis) => (from.position[axis] += n))
    const arc = Math.sin(Math.PI * swing)
    model = place(
      [
        mix(from.position[0], rest[0], swing),
        mix(from.position[1], rest[1], swing) + arc * 26 * k,
        mix(from.position[2], rest[2], swing) + arc * 60 * k,
      ],
      Math.pow(sized, 1 - swing),
      90 * (1 - swing),
      mix(from.turnX + 3 * pull, tiltX, swing),
      tiltZ * swing,
    )
  }
  const above = Math.hypot(...rest.map((n, axis) => model[12 + axis] - n))
  const table = place(apply(desk, [0, 0, -THICK - BOARD]), 1, 0, tiltX, tiltZ)
  return { depth, model, above, table }
}
