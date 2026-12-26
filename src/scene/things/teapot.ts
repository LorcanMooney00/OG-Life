import { Mesh, place } from '../geometry'
import { BRICK } from '../kinds'
import { add, move, type Part } from './shapes'
import { cup, FOOT } from './teapot/cup'
import { glazeArt } from './teapot/glaze'
import { pot } from './teapot/pot'
import { shine } from './teapot/shine'
import { FLOOR, tray } from './teapot/tray'

/** A round teapot of glazed stoneware with two cups, on a wooden tray. */
export function teapot(): Part[] {
  const mesh = new Mesh()
  tray(mesh, [
    [-19, -8, 26],
    [68, -14, FOOT],
    [35, 27, FOOT],
  ])
  add(mesh, pot, { to: place([-19, FLOOR, -8], 1, 14) })
  add(mesh, (m) => cup(m, 1), { to: place([68, FLOOR, -14], 1, 40) })
  add(mesh, (m) => cup(m, 5), { to: place([35, FLOOR, 27], 1, 160) })
  const { mesh: glint, ...light } = shine()
  move(glint.data, 0, place([-19, FLOOR, -8]))
  return [
    { mesh, kind: BRICK, art: glazeArt },
    { mesh: glint, ...light },
  ]
}
