import { bindings } from '../lib/bindings'
import { EDGE, spineDepth, type Volume } from './book'
import { shelved, type Room } from './bookcase'
import { place, type Point } from './geometry'
import { EDGES, LEATHER, PLAIN } from './kinds'
import { beside } from './light/occlusion'
import type { Pictures } from './pictures'
import type { Item } from './item'
import type { Renderer } from './renderer'

/** How much of the lamp gets round a book that is all the way out of the row. */
const ROUND = 0.5

/** Stands a book on the shelf with its spine facing out, lifted out of the row so far. */
export function inRow(
  { deck, books, k }: Room,
  i: number,
  volume: Volume,
  scale: number,
  lift: number,
) {
  const deep = volume.width / 2 + 1 + spineDepth(volume)
  return {
    position: [
      books[i].x + (volume.thick / 2) * scale,
      deck + (bindings[i].tall * k) / 2 + 15 * k * lift,
      books[i].z - deep * scale + 58 * k * lift,
    ] as Point,
    turnX: 2.5 * lift,
    turnY: 90,
  }
}

type Row = {
  room: Room
  renderer: Renderer
  pictures: Pictures
  /** How far each of them is lifted out of it. */
  raised: number[]
  /** How much their leaves look like bundles. */
  bundles: number
}

/** The books in the row, all of it moved by `shift`. The one at `skip` is left out, and
 * `pull` is how far that is out of it. */
export function rowOfBooks(
  { room, renderer, pictures, raised, bundles }: Row,
  shift: Point,
  skip: number,
  pull: number,
): Item[] {
  const { k, stout } = room
  const get = (name: string) => renderer.saved(name)
  const items: Item[] = []
  bindings.forEach(({ thick, tall }, i) => {
    if (i === skip) return
    const { cloth } = pictures.look.covers[i]
    const volume = shelved(thick * stout, tall * k)
    const { position, turnX } = inRow(room, i, volume, 1, raised[i])
    const at = place(
      position.map((n, axis) => n + shift[axis]) as Point,
      1,
      90,
      turnX,
    )
    const crowd = beside(room, raised, i, shift, skip, pull)
    // The further out a book is, the more light gets round it to the ones on
    // its right, or its shadow would come over a title like a shutter.
    const out = raised.map((n, j) => (j === skip ? (n + pull) / 2 : n / 2))
    const shelter = ROUND * Math.max(0, ...out.slice(0, i)) * (1 - raised[i])
    // The shade between the books stays as it is, which `shelter` would thin.
    crowd[11] /= 1 - shelter
    items.push(
      {
        solid: get('spine' + i),
        model: at,
        kind: LEATHER,
        colour: cloth,
        art: pictures.spineOf(i),
        warmth: raised[i],
        shelter,
        crowd,
      },
      ...['cover', 'back'].map((part) => ({
        solid: get(part + i),
        model: at,
        kind: PLAIN,
        colour: cloth,
        shelter,
        crowd,
      })),
      {
        solid: get('pages' + i),
        model: at,
        kind: EDGES,
        colour: EDGE,
        grainScale: bundles,
      },
    )
  })
  return items
}
