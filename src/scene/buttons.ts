import { albumBinding, bindings } from '../lib/bindings'
import type { Room } from './bookcase'
import type { Point } from './geometry'
import { onWall } from './onWall'
import type { Renderer } from './renderer'
import { JAR } from './things/jar'

type Box = { left: number; top: number; width: number; height: number }
export type ShelfSpots = { books: Box[]; jar: Box; card: Box; album: Box }

/** How the bookcase is moved, for the buttons over the books, which are as the reader
 * starts. */
export function viewOnPage(renderer: Renderer, [x, y, z]: Point) {
  const { aside, eye, height, lens, low, turned, width } = renderer
  if (turned) {
    // They are moved from the middle of the screen.
    const spot = { left: width / 2, top: height / 2 }
    return onWall(renderer, [x, y, z], [1, 0, 0], { spot, zoom: 1 }).moves
  }
  const near = (eye * lens) / (eye - z)
  const moved = `scale(${near}) translate(${x}px, ${-y}px)`
  return aside || low ? `translate(${-aside}px, ${-low}px) ${moved}` : moved
}

/** Where each book and the card are on screen, for the buttons over them. */
export function spotsOf(room: Room, renderer: Renderer): ShelfSpots {
  const { deck, gap, k, stout, books, jar, top, album, back, rows } = room
  const { wide, tall } = albumBinding
  const { eye, width, height } = renderer
  // The album is only looked at from its own shelf, and it stands further away.
  const near = (eye + back) / (eye + back - album[2])
  const { look } = rows[2]
  const box = (x: number, y: number, w: number, h: number, z: number) => {
    const [left, upper] = renderer.project([x - w / 2, y + h, z])
    const [right, lower] = renderer.project([x + w / 2, y, z])
    return {
      left,
      top: upper,
      width: right - left,
      height: lower - upper,
    }
  }
  return {
    books: bindings.map(({ thick, tall }, i) =>
      box(books[i].x, deck, thick * stout + gap, tall * k, books[i].z),
    ),
    jar: box(
      jar.at[0],
      deck,
      JAR.wide * stout + gap,
      JAR.high * stout,
      jar.at[2],
    ),
    card: box(0, top - 22 * k, 164 * k, 64 * k, 43 * k),
    album: {
      left: width / 2 + near * (album[0] - (wide * k) / 2),
      top: height / 2 + look - near * (album[1] + tall * k + look),
      width: near * wide * k,
      height: near * tall * k,
    },
  }
}
