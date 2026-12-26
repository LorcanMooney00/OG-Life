import { Mesh, place, type Matrix } from '../../geometry'
import { BRICK, PLAIN } from '../../kinds'
import { move, type Part } from '../shapes'
import { cane } from './cocoa/cane'
import { chocolate, marshmallows } from './cocoa/drink'
import { glaze } from './cocoa/glaze'
import { handle } from './cocoa/handle'
import { mug } from './cocoa/mug'
import { pastryArt } from './cocoa/pastry'
import { pies, plate } from './cocoa/plate'
import { specks } from './cocoa/specks'
import { stuff, type Stuff } from './cocoa/stuff'

const drink = [mug, specks, handle, glaze, chocolate, marshmallows, cane]
const food = [plate, pies]
/** The plate stands in front of the mug, so that they are one picture. */
const BEHIND = place([-39, 0, -34], 1, 10)
const BEFORE = place([39, 0, 22])

/** A mug of hot chocolate, and a plate of mince pies beside it. */
export function cocoa(): Part[] {
  const make = (what: ((all: Stuff) => void)[], to: Matrix) => {
    const all = stuff()
    for (const draw of what) draw(all)
    for (const { data } of Object.values(all)) move(data, 0, to)
    return all
  }
  const [a, b] = [make(drink, BEHIND), make(food, BEFORE)]
  const both = (what: keyof Stuff) => {
    const mesh = new Mesh()
    mesh.join(a[what])
    mesh.join(b[what])
    return mesh
  }
  const dull = { kind: PLAIN, grainScale: 0 }
  return [
    { mesh: both('stone'), ...dull, colour: '#e6d8bd' },
    { mesh: both('clay'), ...dull, colour: '#a97c50' },
    { mesh: both('white'), ...dull, colour: '#f6eee0' },
    { mesh: both('pastry'), kind: BRICK, art: pastryArt },
    { mesh: both('tones'), kind: BRICK, art: 'tones' },
  ]
}
