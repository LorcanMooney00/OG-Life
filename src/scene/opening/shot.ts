import { albumBinding, bindingOf } from '../../lib/bindings'
import { ALBUM } from '../album/artwork'
import type { Stock } from '../art'
import type { Point } from '../geometry'
import type { Pictures } from '../pictures'
import type { Renderer } from '../renderer'
import type { Shelf } from '../shelf'
import { timeline } from './timeline'

// The book on the desk, in the same units as the page.
export const BOARD = 6
export const LIP = 9
export const THICK = 26

type Scene = { renderer: Renderer; pictures: Pictures; shelf: Shelf }
/** Which book it is, and how things were when it was chosen. */
type Choice = {
  index: number
  /** The app has just started, so the shelf is on show for a moment first. */
  launch: boolean
  fromShelf: boolean
  /** Where it comes in from if it is not off the shelf. -1 is the left. */
  side: number
  /** How much of its way the shelf still had to come, from 0 to 1. */
  late: number
  stock: Stock
  /** The real page, and what the canvas covers. */
  page: DOMRect
  bounds: DOMRect
}

/** Works out all that stays the same from the first frame to the last. */
export function planShot(
  { renderer, pictures, shelf }: Scene,
  { index, launch, fromShelf, side, late, stock, page, bounds }: Choice,
) {
  const { eye, width: vw, height: vh } = renderer
  const { k, stout } = shelf.room!
  const { width, height } = page
  const centre: Point = [
    page.left - bounds.left + width / 2 - vw / 2,
    vh / 2 - (page.top - bounds.top) - height / 2,
    0,
  ]
  const art = pictures.artwork(index, width / height, stock)
  const { thick, tall } = bindingOf(index)
  const isAlbum = index === ALBUM
  const { cloth } = pictures.look.covers[index]
  const phone = width > vw * 0.9
  const times = timeline(launch, fromShelf, phone)

  const sized = (tall * k) / (height + 2 * LIP)
  const shelfThick = (thick * (isAlbum ? k : stout)) / sized - 2 * BOARD
  const shelfWidth = isAlbum
    ? (albumBinding.wide * k) / sized
    : Math.min(width, height * 0.68)
  const away = eye * 0.6
  return {
    renderer,
    pictures,
    shelf,
    index,
    side,
    late,
    times,
    art,
    cloth,
    // The screen: how far off the reader is, its size, and the shelf's scale.
    eye,
    vw,
    vh,
    k,
    // The page, and how far its middle is from the middle of the screen.
    width,
    height,
    centre,
    // On the shelf: the scale of the book, and its shape before it is scaled.
    sized,
    shelfThick,
    shelfWidth,
    // How far it comes forward first. A book has to clear the row.
    ahead: isAlbum ? 90 * k : shelfWidth * sized * 1.06 + 40 * k,
    // How far back it lies on the desk, before it comes closer.
    away,
  }
}
export type Shot = ReturnType<typeof planShot>
