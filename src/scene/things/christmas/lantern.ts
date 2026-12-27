import { Mesh, place, STRIDE, type Point } from '../../geometry'
import { BRASS, BRICK, GLASS } from '../../kinds'
import { add, type Part } from '../shapes'
import { candle, TOP } from './lantern/candle'
import { cone } from './lantern/cone'
import { firelit, flame, halos } from './lantern/flame'
import { metalwork, panes } from './lantern/frame'
import { lining, slots } from './lantern/light'
import { sprig } from './sprig'

/** How it is turned, so that two of its sides are in sight. */
const TURNED = place([0, 0, 0], 1, -18)
/** The brightest spot of the flame. */
const FIRE: Point = [0, TOP + 20, 0]

/** An old brass lantern with a candle in it. */
export function lantern(): Part[] {
  const brass = add(new Mesh(), metalwork, { to: TURNED })
  // The side away from the lamp is in the dark, or it would look like tin.
  for (let i = 0; i < brass.data.length; i += STRIDE)
    brass.data[i + 8] *= 1 - 0.95 * Math.max(0, brass.data[i + 3])
  firelit(brass, FIRE, { bright: 1, near: 50 })
  const tones = add(new Mesh(), lining, { to: TURNED })
  firelit(tones, FIRE, { bright: 9, near: 40 })
  const start = tones.data.length
  candle(tones)
  firelit(tones, FIRE, { bright: 5, near: 26, wrap: 0.7, start })
  slots(tones)
  foot(tones)
  const glass = add(new Mesh(), panes, { to: TURNED })
  const [x, y, z] = FIRE
  return [
    { mesh: brass, kind: BRASS, colour: '#9c8462', grainScale: 0.68 },
    { mesh: tones, kind: BRICK, art: 'tones' },
    // On the wall and on the shelf, in the lantern, and in the air around it.
    halos(
      [
        { at: [x, y, -187], size: [300, 260], bright: 0.8 },
        { at: [x, y, -186], size: [170, 170], bright: 0.4 },
        { at: [x, 0.8, 10], size: [240, 140], bright: 1, form: 'lying' },
        { at: [x, y - 10, z - 20], size: [70, 90], bright: 0.4, about: FIRE },
        { at: [x, y + 4, z + 20], size: [34, 46], bright: 1, about: FIRE },
        {
          ...{ at: [x, y - 6, z + 20.5], size: [17, 66], bright: 1 },
          ...{ form: 'flame', about: FIRE },
        },
        { at: [x, y, 80], size: [150, 150], bright: 0.3, about: FIRE },
      ],
      '#d9691c',
    ),
    flame([x, TOP + 2, z + 21], [9, 38], {
      ...{ colour: '#ffae48', heart: 0.8, about: FIRE },
    }),
    { mesh: glass, kind: GLASS },
  ]
}

/** Fir at its foot, with a few berries and a cone. */
function foot(mesh: Mesh) {
  const start = mesh.data.length
  sprig(mesh, {
    ...{ from: [92, 6, 70], to: [12, 7, 92], long: 12, size: 4.6, seed: 3 },
    berries: [
      [56, 9, 100],
      [46, 6, 104],
      [64, 5, 106],
    ],
  })
  sprig(mesh, { from: [66, 6, 70], to: [106, 24, 52], long: 11, seed: 8 })
  // The needles below lie flat on the shelf.
  for (let i = start + 1; i < mesh.data.length; i += STRIDE)
    mesh.data[i] = Math.max(0.8, mesh.data[i])
  cone(mesh, place([98, 15, 82], 36, 0, 24, 76))
}
