import { STRIDE, type Mesh } from '../../../geometry'
import { curve } from '../../shapes'
import type { Outline } from './skin'
import type { Stuff } from './stuff'

/** How high its rim is. */
export const RIM = 88
/** Its side from the shelf up, as it was pulled up on the wheel. */
const side: Outline = curve(
  [
    [29, 0, 0],
    [31.4, 5, 0],
    [35.4, 15, 0],
    [37, 29, 0],
    [36.6, 45, 0],
    [35.6, 60, 0],
    [35, 72, 0],
    [34.9, 80, 0],
    [35.1, 87, 0],
  ],
  2,
).map(([r, y]) => [r, y])
/** How far up its foot is bare clay, and how thick the glaze is from there on. */
const BARE = 8
export const GLAZED = 0.6

/** How wide it is at that height. */
export function wideAt(y: number) {
  const next = side.findIndex(([, high]) => high >= y)
  if (next < 1) return side.at(next)![0]
  const [[a, low], [b, high]] = [side[next - 1], side[next]]
  return a + ((b - a) * (y - low)) / (high - low)
}

/** What is made by hand is never quite round. */
export const wobble = (turn: number) =>
  1 + 0.007 * Math.sin(turn * 2 + 0.7) + 0.004 * Math.sin(turn * 3 + 2)

/** Makes all of a mesh from `start` on like that. Up to `dark` there is less light, as the
 * shelf is near, and so there is on the side that is turned from the lamp. */
export function thrown({ data }: Mesh, start: number, dark: number) {
  for (let i = start; i < data.length; i += STRIDE) {
    const turn = Math.atan2(data[i], data[i + 2])
    data[i] *= wobble(turn)
    data[i + 2] *= wobble(turn)
    data[i + 8] =
      (0.4 + 0.6 * Math.min(1, data[i + 1] / dark)) *
      (0.84 + 0.16 * Math.cos(turn + 0.84))
  }
}

/** The mug, on a foot of bare clay. */
export function mug({ stone, clay }: Stuff) {
  const foot: Outline = [
    [27, 0],
    ...[0.4, 2, 5, BARE + 2].map((y): [number, number] => [wideAt(y), y]),
  ]
  let start = clay.data.length
  clay.lathe(foot, 0, 0, 0, 48)
  thrown(clay, start, 26)
  start = stone.data.length
  const body: Outline = [
    [wideAt(BARE), BARE],
    [wideAt(BARE + 1) + GLAZED, BARE + 1],
    ...side
      .filter(([, y]) => y > BARE + 3 && y < 80)
      .map(([r, y]): [number, number] => [r + GLAZED, y]),
  ]
  stone.lathe(body, 0, 0, 0, 48)
  thrown(stone, start, 26)
  // The lower edge of its glaze is not quite straight.
  const { data } = stone
  for (let i = start; i < data.length; i += STRIDE)
    if (data[i + 1] < BARE + 3) {
      const turn = Math.atan2(data[i], data[i + 2])
      data[i + 1] += 0.8 * Math.sin(turn * 3 + 1) + 0.5 * Math.sin(turn * 8)
    }
}
