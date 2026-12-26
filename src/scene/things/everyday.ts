import { atop } from './atop'
import { boat } from './boat'
import { paintbrushes } from './brushes'
import { camera } from './camera'
import { clock } from './clock'
import { plant } from './plant'
import { telescope } from './telescope'
import { beyond, on, type Thing } from './thing'

/** What is on the shelves, wherever there is no picture. */
export const everyday: Record<string, Thing> = {
  boat: {
    ...{ make: boat, places: beyond(-1, 0, [0, -120], -14), size: 1 },
    ...{ room: [110, 310, 0], foot: [58, 12, 24] },
  },
  telescope: {
    ...{ make: telescope, places: beyond(1, 0, [0, -120], -40), size: 1 },
    ...{ room: [100, 275, 0], foot: [40, 40, 34] },
  },
  plant: {
    ...{ make: plant, places: on(-1, 1, [4, -112]), size: 1.08 },
    ...{ room: [170, 240, 250], foot: [46, 80, 46] },
  },
  camera: {
    ...{ make: camera, places: on(1, 1, [0, -96], -14), size: 1.24 },
    ...{ room: [150, 140, 0], foot: [94, 90, 24] },
  },
  brushes: {
    ...{ make: paintbrushes, places: on(-1, 2, [-28, -104]), size: 1.34 },
    ...{ room: [130, 260, 0], foot: [38, 80, 38] },
  },
  clock: {
    ...{ make: clock, places: on(1, 2, [0, -120]), size: 1.55 },
    ...{ room: [90, 160, 0], foot: [78, 110, 32] },
  },
  ...atop,
}
