import type { Volume } from '../book'
import { clamp, smooth } from '../easing'
import { place, type Matrix, type Point } from '../geometry'
import { thrown } from '../light/aloft'
import { beside, resting } from '../light/occlusion'
import type { Box } from '../light/shadow'
import { lamp, type Item } from '../renderer'
import { WOOD } from '../shaders'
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
  const row = shelfBehind(shot, now)
  const desk = deskBelow(shot, volume, above, table)
  desk.aloft = [...thrown(volume, model, table, lamp), ...row.shade]
  const book = [
    ...outside(shot, now, volume, model),
    ...inside(shot, now, volume, model),
  ]
  leaveRow(shot, now, book, desk, row.crowd)
  renderer.draw(
    [...row.items, desk, ...book],
    pictures.grain,
    lamplight(shot, now, depth),
  )
}

/** The shelf it came off, and how the row crowds it while it is still there. */
function shelfBehind(
  { renderer, shelf, index, times, eye, vh, k }: Shot,
  { t, behind, pull }: Progress,
) {
  const { fromShelf, start, land } = times
  const items: Item[] = []
  let crowd: number[] | undefined
  let shade = [0, 0, 0, -99]
  // The shelf is long out of sight before the desk starts to take shadows.
  // Drawn any later, it would throw one across the desk and then vanish.
  if (fromShelf && t < land - 120) {
    // The camera drops from the shelf to the desk below it.
    const drop = smooth(clamp((t - start - 330) / 500))
    const shift: Point = [0, drop * vh * 2.6, 260 * k * behind]
    items.push(...shelf.items(place(shift), index, pull))
    crowd = beside(shelf.room!, shelf.raised, index, shift)
    shade = beneath(renderer.saved('frame').box, shift, eye, vh * 0.4)
  }
  return { items, crowd, shade }
}

/**
 * How far a spot is behind the lower edge of the bookcase, as the reader sees
 * it, in steps of `soft`.
 */
function beneath([low, high]: Box, shift: Point, eye: number, soft: number) {
  const y = low[1] + shift[1]
  // Once it is above the reader, its underside shows as far as the back.
  const z = eye - (y < 0 ? high : low)[2] - shift[2]
  const size = Math.hypot(z, y) * soft
  return [0, z / size, y / size, (-y * eye) / size]
}

/** The desk, with the book still this far `above` where it comes to rest. */
function deskBelow(
  { renderer, pictures, eye }: Shot,
  volume: Volume,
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
    crowd: resting(volume, above, table),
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
    // The book's own shadow arrives on the desk as it lands.
    desk.shelter = 1 - landed
  }
}
