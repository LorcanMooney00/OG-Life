import { place, STRIDE } from '../../geometry'
import { BRASS, BRICK, WOOD } from '../../kinds'
import { move, type Part } from '../shapes'
import { cord } from './train/cord'
import { engine } from './train/engine'
import { stuff } from './train/stuff'
import { wagon } from './train/wagon'

/** How it stands on the shelf, so that one sees the front of it, too. */
const TURNED = place([-7, 0.2, 4], 1.04, -22)
/** Paint is brighter than the wood under it, and so is wood that is rubbed bare. */
const PAINT = 2.4
const BARE = 1.9

/** An old wooden toy train, which brings the presents to the tree. */
export function train(): Part[] {
  const all = stuff()
  engine(all)
  wagon(all)
  cord(all)
  const { red, green, bare, brass, tones } = all
  for (const [{ data }, bright] of [
    [red, PAINT],
    [green, PAINT],
    [bare, BARE],
  ] as const)
    for (let i = 8; i < data.length; i += STRIDE) data[i] *= bright
  for (const { data } of Object.values(all)) move(data, 0, TURNED)
  const wood = { kind: WOOD, art: 'wood' } as const
  return [
    { mesh: red, ...wood, colour: '#f01cb4' },
    { mesh: green, ...wood, colour: '#16ffd8' },
    { mesh: bare, ...wood, colour: '#ffecd8' },
    { mesh: brass, kind: BRASS, colour: '#c9b396' },
    { mesh: tones, kind: BRICK, art: 'tones' },
  ]
}
