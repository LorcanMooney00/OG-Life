import {
  backMesh,
  coverMesh,
  EDGE,
  insetMesh,
  leafMesh,
  liningMesh,
  pagesMesh,
  spineMesh,
  type Volume,
} from '../book'
import { albumShape, stretched, windowOf } from '../album/cover'
import { clamp, mix, smooth } from '../easing'
import { Mesh, type Matrix } from '../geometry'
import { EDGES, LEATHER, PAPER, PLAIN, WINDOW } from '../kinds'
import { coverSheet, leafSheet } from '../light/sheet'
import type { Item, Picture } from '../renderer'
import type { Shot } from './shot'
import { LEAVES, type Progress } from './timeline'

// The book changes shape as it opens, so each part of it is made again for
// every frame, in place of the last one with its name.

/** The outside of the book: its spine, its boards and the block of pages. */
export function outside(
  { renderer, pictures, shelf, index, times, art, cloth, ...page }: Shot,
  { t, pull, swing, open }: Progress,
  volume: Volume,
  model: Matrix,
): Item[] {
  const { fromShelf, land } = times
  // Foil warms as the book comes out, and cools once it is on the desk.
  const warmth = fromShelf
    ? Math.max(shelf.raised[index], pull) *
      (1 - smooth(clamp((t - land + 200) / 350)))
    : 0
  const book: Item[] = [
    {
      solid: renderer.solid('open-spine', spineMesh(volume)),
      model,
      // Once the cover is nearly upright it hides all but a sliver of this,
      // beside the first page, where the gold lines looked like stray specks.
      kind: open > 0.45 ? PLAIN : LEATHER,
      colour: cloth,
      art: pictures.spineOf(index),
      warmth,
    },
    {
      solid: renderer.solid('open-back', backMesh(volume)),
      model,
      kind: PLAIN,
      colour: cloth,
    },
    {
      solid: renderer.solid('open-cover', coverMesh(volume)),
      model,
      kind: LEATHER,
      colour: cloth,
      art: art.cover,
      warmth,
      sheet: coverSheet(volume),
    },
    {
      solid: renderer.solid('open-pages', pagesMesh(volume)),
      model,
      kind: EDGES,
      colour: EDGE,
      grainScale: shelf.bundles,
    },
  ]
  if (!art.album) return book
  // It has another shape on the shelf, and so another cover, which gives way to
  // this one in the air. All there is on them keeps its shape and its place.
  const { cover, photo } = art.album
  const aspect = volume.width / volume.height
  const turned = smooth(clamp((swing - 0.3) / 0.3))
  const leather = book.find(({ art: on }) => on === art.cover)!
  const front = (art: Picture, from: number, over: number): Item => ({
    ...leather,
    solid: renderer.solid(
      'open-front' + over,
      insetMesh(volume, stretched(aspect, from), over),
    ),
    art,
  })
  if (turned < 1) {
    leather.art = cover
    book.push(front(cover, albumShape, 0.3))
  }
  if (turned && swing < 1)
    book.push({
      ...front(art.cover, page.width / page.height, 0.6),
      faint: turned < 1 ? turned : undefined,
    })
  if (photo)
    book.push({
      solid: renderer.solid(
        'open-photo',
        insetMesh(volume, windowOf(aspect), 1),
      ),
      model,
      kind: PAPER,
      art: photo,
    })
  return book
}

/** The inside: its lining, its leaves and a clear window over the real page. */
export function inside(
  { renderer, times, art, cloth, width, height }: Shot,
  { t, swing, open }: Progress,
  volume: Volume,
  model: Matrix,
): Item[] {
  const { lifts, turning, last } = times
  const items: Item[] = []
  const turns = lifts.map((at) => {
    const raw = clamp((t - at) / turning)
    return mix(raw, smooth(raw), 0.75)
  })
  if (open > 0)
    items.push({
      solid: renderer.solid('open-lining', liningMesh(volume, turns[0])),
      model,
      kind: PLAIN,
      colour: endpaper(cloth),
      // The lamp reaches it before it faces the way the shadow map looks. Left to
      // the map, it would stay dark until then and light up all at once. Any
      // sooner than this, a corner that passes close to the lamp would flash.
      shelter:
        smooth(clamp((open - 0.5) / 0.22)) *
        (1 - smooth(clamp((open - 0.74) / 0.12))),
    })
  if (swing === 1)
    turns.forEach((turn, i) => {
      items.push({
        solid: renderer.solid(
          'open-leaf' + i,
          leafMesh(
            volume,
            turn,
            (LEAVES - i) * 0.5,
            (i + 1) * 0.5,
            turns[i - 1] ?? open,
            turns[i + 1] ?? 0,
          ),
        ),
        model,
        kind: PAPER,
        art: i ? art.ruled : art.title,
        back: art.ruled,
        sheet: leafSheet(volume, i + 1, turn, i === LEAVES - 1),
      })
    })
  if (t >= last)
    items.push({
      solid: renderer.solid(
        'open-window',
        new Mesh().sheet(-width / 2, -height / 2, width / 2, height / 2, 0.1),
      ),
      model,
      kind: WINDOW,
      art: art.ruled,
    })
  return items
}

/** The colour of the lining: pale paper, with a little of the cloth in it. */
function endpaper(cloth: string) {
  const part = (i: number, to: number) =>
    Math.round(mix(parseInt(cloth.slice(i, i + 2), 16), to, 0.42))
      .toString(16)
      .padStart(2, '0')
  return '#' + part(1, 236) + part(3, 214) + part(5, 178)
}
