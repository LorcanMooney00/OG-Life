import { place, STRIDE, type Matrix } from '../../../geometry'
import { add } from '../../shapes'
import { thrown } from './mug'
import { crust, filling } from './pie'
import type { Outline } from './skin'
import type { Stuff } from './stuff'

/** The plate, of the same clay and with the same green edge as the mug. */
export function plate({ stone, clay, tones }: Stuff) {
  const under: Outline = [
    [27, 0],
    [29, 0.4],
    [30, 2],
    [47, 3.2],
    [57, 4.8],
  ]
  let start = clay.data.length
  clay.lathe(under, 0, 0, 0, 52)
  thrown(clay, start, 9)
  const top: Outline = [
    [54, 5.6],
    [49, 4.6],
    [44, 4.1],
    [0, 4],
  ]
  start = stone.data.length
  stone.lathe(top, 0, 0, 0, 52)
  thrown(stone, start, 7)
  const edge: Outline = [
    [54, 3.9],
    [58, 4.8],
    [59.8, 6.2],
    [59, 7.3],
    [57.4, 7.1],
    [53, 5.5],
  ]
  start = tones.data.length
  add(tones, (m) => m.lathe(edge, 0, 0, 0, 52), { tone: 'fir1' })
  for (let i = start; i < tones.data.length; i += STRIDE)
    if (tones.data[i + 4] < 0) tones.data[i + 8] = 0.5
}

/** Three mince pies on it: two side by side, and one that leans on those. */
export function pies({ pastry, tones }: Stuff) {
  const all: [to: Matrix, isFlat: boolean][] = [
    [place([-24.4, 4, -18], 0.95, 20), true],
    [place([24, 4, -20], 0.95, 50), true],
    [place([-3, 20, 4], 0.96, 4, 64), false],
  ]
  all.forEach(([to, isFlat], i) => {
    add(pastry, (m) => crust(m, i * 7 + 1, isFlat), { to })
    add(tones, (m) => filling(m, i * 7 + 1), { to })
  })
}
