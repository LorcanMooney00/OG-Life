import { Mesh, place } from '../../geometry'
import { BRICK } from '../../shaders'
import { add, type Part } from '../shapes'
import { bow } from './bow'
import { branches, HIGH, inside } from './tree/branches'
import { star } from './tree/star'
import { beads, glimmer, hangings, STAR, starlight } from './tree/trim'
import { NECK, wrap } from './tree/wrap'

/** A little Christmas tree, with its roots wrapped in sacking. */
export function tree(): Part[] {
  const fir = new Mesh()
  const trunk: [number, number][] = [
    [6, 40],
    [1, HIGH],
  ]
  add(fir, (m) => m.lathe(trunk, 0, 0, 0, 8), { tone: 'bark0' })
  inside(fir)
  branches(fir)
  ribbon(fir)
  const gold = hangings()
  add(gold.mesh, (m) => star(m, STAR, 18), { tone: 'ballGold' })
  add(gold.mesh, beads, { tone: 'ballGold' })
  return [
    { mesh: fir, kind: BRICK, art: 'tones' },
    wrap(),
    gold,
    glimmer(),
    starlight(),
  ]
}

/** Tied around the sacking, with a bow that hangs over its folds. */
function ribbon(mesh: Mesh) {
  const round = 19
  const band: [number, number][] = [
    [round, NECK - 4],
    [round + 1.2, NECK - 2.6],
    [round + 1.2, NECK + 2.6],
    [round, NECK + 4],
  ]
  add(mesh, (m) => m.lathe(band, 0, 0, 0, 24), { tone: 'garnet' })
  const size = 30
  bow(mesh, place([0, NECK - 5, round + 1], size, 0, 8), {
    tones: ['ruby', 'garnet'],
    wide: 6 / size,
    edge: 0.62,
  })
}
