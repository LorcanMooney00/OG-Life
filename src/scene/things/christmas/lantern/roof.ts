import { place, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { bead, squared, type Outline } from './brass'

/** A roof with four sides that curve up to a chimney, and a ring to carry it by. */
export function roof(mesh: Mesh) {
  const slope: Outline = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9
    return [45 - 30 * t ** 0.56, 158 + 34 * t]
  })
  squared(mesh, slope)
  // A bead along each of its ridges.
  for (const turn of [45, 135, 225, 315]) {
    const a = (turn * Math.PI) / 180
    const ridge = slope.map(([half, y]): Point => {
      const out = half * Math.SQRT2
      return [out * Math.sin(a), y, out * Math.cos(a)]
    })
    bead(mesh, ridge, 1.3)
  }
  const spin = (outline: Outline) => mesh.lathe(outline, 0, 0, 0, 28)
  spin([
    [17, 190],
    [17, 193],
    [13, 194],
    [13, 194],
    [13, 207],
  ])
  spin([
    [13, 206],
    [20, 206],
    [20.5, 207.5],
    [19, 209.5],
    [10, 214.5],
    [4, 217],
    [3.4, 221],
    [0, 222],
  ])
  const ring = Array.from({ length: 33 }, (_, i): Point => {
    const a = (i / 32) * Math.PI * 2
    return [15 * Math.sin(a), 235 - 15 * Math.cos(a), 0]
  })
  add(mesh, (m) => bead(m, ring, 1.7), { to: place([0, 0, 0], 1, -10) })
}
