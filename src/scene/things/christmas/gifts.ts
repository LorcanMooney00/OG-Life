import type { Tone } from '../../bricks/palette'
import { Mesh, place, type Point } from '../../geometry'
import { BRICK, PLAIN } from '../../shaders'
import { add, type Part } from '../shapes'
import { band } from './gifts/band'
import { baubles } from './bauble'
import { bow } from './bow'
import { dots, folds, parcel } from './gifts/parcel'
import { tied } from './gifts/twine'

/** How wide, how high and how deep each of them is. */
const RUBY: Point = [100, 80, 72]
const EMERALD: Point = [70, 54, 54]
const KRAFT: Point = [72, 98, 22]

/** Three presents: one on top of another, and one that leans on them. */
export function gifts(): Part[] {
  const tones = new Mesh()
  const kraft = new Mesh()
  add(tones, ruby, { to: place([-42, 0, -14], 1, 18) })
  add(tones, emerald, { to: place([-46, RUBY[1], -14], 1, -13) })
  // It stands on its lower edge at the back.
  const leaning = place([42, 2.3, 40], 1, -9, -12)
  add(kraft, (m) => parcel(m, KRAFT), { to: leaning })
  add(tones, (m) => tied(m, KRAFT), { to: leaning })
  return [
    { mesh: tones, kind: BRICK, art: 'tones' },
    { mesh: kraft, kind: PLAIN, colour: '#9c7a56', grainScale: 0.35 },
    ...baubles({ gold: [{ at: [96, 15, 44], radius: 15 }] }),
  ]
}

/** Dotted paper, with a cream ribbon both ways round it. */
function ruby(mesh: Mesh) {
  const colours: { silk: Tone; paper: Tone } = { silk: 'satin2', paper: 'ruby' }
  parcel(mesh, RUBY, 'ruby')
  folds(mesh, RUBY, { way: -1, tone: 'ruby' })
  dots(mesh, RUBY, 17, 'satin0')
  band(mesh, RUBY, { over: false, at: 40, wide: 5.5, ...colours })
  band(mesh, RUBY, { over: true, at: 0, wide: 5.5, ...colours })
}

/** Plain paper, with a gold ribbon and its bow. */
function emerald(mesh: Mesh) {
  const colours: { silk: Tone; paper: Tone } = { silk: 'satin0', paper: 2 }
  const [, high, deep] = EMERALD
  parcel(mesh, EMERALD, 2)
  folds(mesh, EMERALD, { way: 1, tone: 2 })
  band(mesh, EMERALD, { over: false, at: 27, wide: 4.5, ...colours })
  band(mesh, EMERALD, { over: true, at: 0, wide: 4.5, ...colours })
  const size = 35
  bow(mesh, place([0, high, 0], size), {
    tones: ['satin0', 'satin1'],
    wide: 6 / size,
    edge: deep / 2 / size,
  })
}
