import { Mesh } from '../../geometry'
import { BRICK } from '../../shaders'
import { add, type Part } from '../shapes'
import { bow } from './tree-bow'
import { branches, HIGH, inside } from './tree-branches'
import { star } from './tree-star'
import { beads, glimmer, hangings, STAR, starlight } from './tree-trim'
import { NECK, wrap } from './tree-wrap'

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
  bow(fir, [0, NECK, 24], 19)
  const [gold, ...glass] = hangings()
  star(gold.mesh, STAR, 18)
  beads(gold.mesh)
  return [
    { mesh: fir, kind: BRICK, art: 'tones' },
    wrap(),
    ...[gold, ...glass],
    glimmer(),
    starlight(),
  ]
}
