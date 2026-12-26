import type { Mesh, Point } from '../../../geometry'
import { block } from '../block'
import { planed } from './wood'

type Roof = {
  /** From where to where along the engine, and half as wide as it is. */
  from: number
  to: number
  half: number
  /** How high its lower edge is and the middle of it. */
  eave: number
  ridge: number
}

/** The roof of the cab: one thick piece of bare wood, rounded on top. */
export function roof(bare: Mesh, { from, to, half, eave, ridge }: Roof) {
  const rise = ridge - eave - 3
  const at = (u: number, inset: number): [Point, Point] => {
    const s = u * 2 - 1
    const slope = (2 * rise * s) / half
    const long = Math.hypot(1, slope)
    const y = eave + 3 + rise * (1 - s * s)
    return [
      [0, y - inset, s * (half - inset)],
      [0, 1 / long, slope / long],
    ]
  }
  const draw = (m: Mesh) => {
    m.grid(18, 3, (u, v) => {
      const inset = v === 0 || v === 1 ? 1.2 : 0
      const [[, y, z], [, p, q]] = at(u, inset)
      const x = [from, from + 1.2, to - 1.2, to][Math.round(v * 3)]
      const end = inset ? (v ? 0.7 : -0.7) : 0
      return [[x, y, z], [end, p, q], 0, 0]
    })
    // Its end in front, and its edge along the side.
    m.grid(18, 1, (u, v) => {
      const [[, y, z]] = at(u, 1.2)
      return [[to, v ? eave : y, z], [1, 0, 0], 0, 0]
    })
    const [low, high]: [Point, Point] = [
      [from, eave, 0.3 - half],
      [to, eave + 3.4, half - 0.3],
    ]
    block(m, low, high, { round: 1.4 })
  }
  planed(bare, draw, { from: 0.27 })
}
