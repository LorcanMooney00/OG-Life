import { STRIDE, type Matrix, type Mesh } from '../../geometry'
import { add } from '../shapes'

/** From one end to the other: how far out it is there, how far along, and how much light
 * gets in there. Two spots in the same place make a sharp edge. */
export type Outline = [out: number, along: number, open?: number][]

type Turned = {
  to?: Matrix
  steps?: number
  /** Where in the picture of the wood it is from. Without that it is metal. */
  from?: number
  /** How much of it one picture covers, around it and along it. */
  covers?: [around: number, along: number]
}
/** The same along the grain of the wood and across it. */
const WOOD = [420, 150]

/** Something turned on a lathe, up along y until `to` moves it. Wood has its grain along
 * it, as the square piece had that it was before. Metal has fine rings around it from the
 * tool, and its picture meets itself only at its left and right side. */
export function turned(
  mesh: Mesh,
  outline: Outline,
  { to, steps = 24, from, covers = [150, 12] }: Turned = {},
) {
  const shape = outline.map(([out, along]): [number, number] => [out, along])
  const last = outline.length - 1
  const draw = (m: Mesh) => {
    const start = m.data.length
    m.lathe(shape, 0, 0, 0, steps)
    const { data } = m
    for (let i = start; i < data.length; i += STRIDE) {
      const [x, y, z] = [data[i], data[i + 1], data[i + 2]]
      const [out, , open = 1] = outline[Math.round(data[i + 7] * last)]
      const round = Math.acos(Math.max(-1, Math.min(1, x / (out || 1)))) * out
      const isMetal = from === undefined
      data[i + 6] = isMetal ? round / covers[0] : y / WOOD[0] + from
      data[i + 7] = isMetal ? y / covers[1] : (x + z * 0.4) / WOOD[1] + from
      data[i + 8] = open
    }
  }
  return add(mesh, draw, { to })
}
