import { place } from '../../../geometry'
import { add } from '../../shapes'
import { spun } from './brass'
import type { Stuff } from './stuff'
import { turned, type Outline } from './wood'

/** The steam dome, `x` along the engine. */
export function dome({ brass }: Stuff, x: number) {
  const bell: Outline = [
    [9.6, 57.6],
    [8.4, 60],
    [7.6, 61.6],
    [7.6, 65.4],
    [6.6, 68.8],
    [4, 71],
    [0, 71.8],
  ]
  spun(brass, bell, { to: place([x, 0, 0]), steps: 20 })
}

/** The chimney, with a rim of brass and dark inside. */
export function chimney({ red, brass, tones }: Stuff, x: number) {
  const to = place([x, 0, 0])
  const stem: Outline = [
    [10, 56],
    [9, 59],
    [6.9, 62],
    [6, 67],
    [6.1, 78],
    [7.3, 87],
    [10.6, 93.6],
  ]
  turned(red, stem, { to, grain: 1, from: 0.33, steps: 22 })
  const rim: Outline = [
    [10.4, 93],
    [12, 93.8],
    [12.4, 96],
    [11.6, 98],
    [9.8, 98.6],
    [8.8, 97.2],
  ]
  spun(brass, rim, { to, steps: 26 })
  const inside: Outline = [
    [8.9, 97.4],
    [7, 92.6],
    [0, 91.6],
  ]
  add(tones, (m) => m.lathe(inside, 0, 0, 0, 16), { tone: 'hide0', to })
}
