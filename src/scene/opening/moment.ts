import { clamp, smooth } from '../easing'
import { place, type Matrix, type Point } from '../geometry'
import { WOOD } from '../kinds'
import { beneath, gone, resting, thrown } from '../light/aloft'
import { lampWay } from '../light/lamp'
import { beside } from '../light/occlusion'
import { ALBUM } from '../album/artwork'
import type { Item } from '../renderer'
import { CLOSER } from '../shelf'
import { lamplight } from './lamplight'
import { inside, outside } from './parts'
import { path, shape } from './path'
import type { Shot } from './shot'
import { progress, type Progress } from './timeline'

/** Draws one moment of an opening, `t` milliseconds in. */
export function paintMoment(shot: Shot, t: number) {
  const { renderer, pictures } = shot
  const now = progress(shot.times, t, shot.late)
  const volume = shape(shot, now)
  const { depth, model, above, table } = path(shot, now, volume)
  const view = lamplight(shot, now, depth)
  const row = shelfBehind(shot, now, table)
  const desk = deskBelow(shot, above, table)
  desk.aloft = [
    ...thrown(volume, model, table, lampWay(view.evening)),
    ...resting(volume, model, table),
    ...row.shade,
  ]
  const book = [
    ...outside(shot, now, volume, model),
    ...inside(shot, now, volume, model),
  ]
  leaveRow(shot, now, book, desk, row.crowd)
  renderer.draw(
    [...row.items, ...(row.isStill ? [] : [desk]), ...book],
    pictures.grain,
    view,
    row.around,
    renderer,
  )
}

/**
 * The shelf it came off, with the room around a small one, how the row crowds it while
 * it is still there, and the shade of it all on the desk.
 */
function shelfBehind(
  { renderer, shelf, index, times, eye, vh, k }: Shot,
  { t, behind, pull }: Progress,
  desk: Matrix,
) {
  const { fromShelf, start, land } = times
  const items: Item[] = []
  let crowd: number[] | undefined
  let shade = gone
  let around: ReturnType<typeof shelf.around>
  // Until the camera leaves it the desk is out of sight, or would come through a small one.
  let isStill = false
  // The shelf is long out of sight before the desk starts to take shadows.
  // Drawn any later, it would throw one across the desk and then vanish.
  if (fromShelf && t < land - 120) {
    // The camera drops from the shelf to the desk below it.
    const drop = smooth(clamp((t - start - 330) / 500))
    isStill = !drop
    const [x, y, z] = shelf.view()
    const shift: Point = [x, y + drop * vh * 2.6, z + CLOSER * k * behind]
    items.push(...shelf.items(place(shift), index, pull))
    around = shelf.around(shift)
    if (index !== ALBUM) crowd = beside(shelf.room!, shelf.raised, index, shift)
    // Gone by the time the shelf is, or it would go out all at once.
    const { box } = renderer.saved('frame')
    shade = beneath(box, shift, desk, eye, 1 - drop * drop)
  }
  return { items, crowd, shade, around, isStill }
}

/** The desk, with the book still this far `above` where it comes to rest. */
function deskBelow(
  { renderer, pictures, eye }: Shot,
  above: number,
  table: Matrix,
): Item {
  return {
    solid: renderer.saved('desk'),
    model: table,
    kind: WOOD,
    art: pictures.wood,
    colour: '#dccabf',
    casts: false,
    // Nothing shows in the desk until the book is most of the way down.
    varnish:
      above < eye * 0.3
        ? [
            [0, 0, 0],
            [0, 0, 1],
          ]
        : undefined,
  }
}

/**
 * The book keeps the shade of the row until it is out, and then has none until
 * it lands on the desk.
 */
function leaveRow(
  { times }: Shot,
  { t }: Progress,
  book: Item[],
  desk: Item,
  crowd: number[] | undefined,
) {
  const { fromShelf, start, land } = times
  if (fromShelf && t < land + 60) {
    // Leave the shelf's own depth and shadow behind once out of the row.
    const free = clamp((t - start - 300) / 120)
    const landed = smooth(clamp((t - land + 120) / 180))
    for (const item of book) {
      item.held = free > 0
      item.shelter = free * (1 - landed)
      if (free < 1) item.crowd = crowd
    }
    // Until then the desk has a plainer shadow, from `aloft`. The map takes over
    // while the book is still shut, when the two look the same.
    desk.shelter = 1 - smooth(clamp((t - land + 120) / 80))
  }
}
