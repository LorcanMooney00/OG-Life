import { Mesh, place, type Point } from '../geometry'
import { BRASS, BRICK, GLASS, WOOD } from '../kinds'
import { halos } from './christmas/lantern/flame'
import type { Part } from './shapes'
import { wirelessArt } from './wireless/art'
import { FRONT, shell } from './wireless/case'
import { bezel, face, glass } from './wireless/dial'
import { bars, cloth, panel } from './wireless/front'
import { knob } from './wireless/knob'
import { turned, type Outline } from './wireless/turned'

/** The middle of the dial, and of either knob, with how far that is turned. */
const DIAL: Point = [54, 91, FRONT]
const knobs: [at: Point, turn: number][] = [
  [[35, 36, FRONT], -0.9],
  [[73, 36, FRONT], 0.5],
]

const foot: Outline = [
  [0, 0, 0.4],
  [6, 0, 0.4],
  [7.6, 2, 0.8],
  [7.4, 5, 0.8],
  [5.4, 7, 0.4],
  [6.4, 10, 0.2],
]

/** A small old wireless in walnut, with a faint light behind its dial. */
export function wireless(): Part[] {
  const wood = shell(new Mesh())
  panel(wood)
  bars(wood)
  const brass = new Mesh()
  const front = new Mesh()
  cloth(front, brass)
  face(front, DIAL)
  bezel(brass, DIAL)
  for (const [at, turn] of knobs) knob(front, brass, at, turn)
  for (const x of [-70, 70])
    for (const z of [-21, 21])
      turned(front, foot, place([x, 0, z]), { colour: 'foot', steps: 16 })
  const [x, y, z] = DIAL
  return [
    { mesh: wood, kind: WOOD, art: 'wood', grainScale: 1.4 },
    { mesh: brass, kind: BRASS, colour: '#c9b08a' },
    { mesh: front, kind: BRICK, art: wirelessArt },
    halos([{ at: [x, y, z + 9], size: [76, 76], bright: 0.16 }], '#d9782c'),
    { mesh: glass(DIAL), kind: GLASS },
  ]
}
