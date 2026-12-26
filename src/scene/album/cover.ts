import { albumBinding } from '../../lib/bindings'
import {
  canvas,
  fit,
  FOIL,
  leather,
  lettering,
  medallion,
  plate,
  rule,
  type Cover,
} from '../art'
import type { Inset } from '../book'
import { BORDER, WIDE } from '../bricks/frame'
import { CUT } from '../bricks/photos'

/** How wide the cover is for how high, as it stands on the shelf. */
export const albumShape = albumBinding.wide / albumBinding.tall

/** A photo of a week with the card around it, in studs, and how high that is. */
const CARD = 1.3
const photo = WIDE.map((n) => n + 2 * (BORDER - CUT))
const [across, up] = photo.map((n) => n + 2 * CARD)
/** Everything on the cover is as far down on the shelf as on the desk, so that one
 * can give way to the other in the air. */
const MIDDLE = 0.385
const TITLE = 0.675
const PLATE = 0.86

/** Where on the cover the photo goes. */
export function windowOf(aspect: number): Inset {
  const m = Math.min(aspect, 1)
  const [left, right] = [0.18 * m, aspect - 0.065 * m]
  const wide = Math.min(0.84 * (right - left), (0.39 * across) / up)
  const x = (left + right - wide) / 2
  const half = (wide * up) / across / 2
  return {
    columns: [
      [x / aspect, 0],
      [(x + wide) / aspect, 1],
    ],
    rows: [
      [MIDDLE - half, 0],
      [MIDDLE + half, 1],
    ],
  }
}

/** All that is drawn on it, from the top down: how far down it is, and how far it
 * reaches from there for how wide the cover is. */
const drawn = [
  [0, 0.02],
  [0, 0.15],
  [MIDDLE, -0.235],
  [MIDDLE, 0.235],
  [TITLE, -0.1],
  [TITLE, 0.07],
  [PLATE, -0.07],
  [PLATE, 0.03],
  [1, -0.14],
  [1, -0.02],
]

/**
 * A cover that was drawn for another shape. Only the bare leather is stretched, so
 * that all there is on it stays as it was. A cover that is any wider than on the
 * shelf has no room for that, and is stretched as a whole.
 */
export function stretched(aspect: number, from: number): Inset {
  const [a, b] = [aspect, from].map((n) => Math.min(n, albumShape))
  return {
    columns: [
      [0.02, 0.02],
      [0.98, 0.98],
    ],
    rows: drawn.map(([at, reach]) => [at + reach * a, at + reach * b]),
  }
}

/** The cover of the album: its name, and an emblem until there is a photo. */
export function albumCover(
  cover: Cover,
  index: number,
  aspect: number,
  hasPhoto: boolean,
) {
  const bound = leather(aspect)
  const { c, h, m, left, right, cx } = bound
  if (!hasPhoto) medallion(bound, index, MIDDLE * h, m * 0.19)
  const name = lettering(cover.name)
  c.fillStyle = FOIL
  fit(c, name, 500, m * 0.115, (right - left) * 0.84)
  c.fillText(name, cx, TITLE * h)
  rule(bound, TITLE * h + m * 0.052)
  plate(bound, cover.plate, PLATE * h)
  return c.canvas
}

/** A photo on the card it is stuck to the cover with. */
export function mounted(photo: HTMLCanvasElement) {
  const card = canvas(across * 24, up * 24, '#efe4cc')
  const { width, height } = card.canvas
  const edge = CARD * 24
  card.drawImage(photo, edge, edge, width - 2 * edge, height - 2 * edge)
  return card.canvas
}
