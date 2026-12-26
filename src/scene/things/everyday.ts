import { atop } from './atop'
import { paintbrushes } from './brushes'
import { camera } from './camera'
import { wateringCan } from './can'
import { clock } from './clock'
import { easel } from './easel'
import { plant } from './plant'
import { teapot } from './teapot'
import { beyond, on, type Thing } from './thing'
import { wireless } from './wireless'

/** What is on the shelves, wherever there is no picture. */
export const everyday: Record<string, Thing> = {
  plant: {
    ...{ make: plant, places: on(-1, 1, [4, -112]), size: 1.08 },
    ...{ room: [170, 240, 250], foot: [46, 80, 46] },
  },
  wateringCan: {
    ...{ make: wateringCan, places: beyond(-1, 1, [0, -115]), size: 1.1 },
    ...{ room: [105, 190, 0], foot: [60, 60, 40] },
  },
  camera: {
    ...{ make: camera, places: on(1, 1, [0, -96], -14), size: 1.24 },
    ...{ room: [150, 140, 0], foot: [94, 90, 24] },
  },
  wireless: {
    ...{ make: wireless, places: beyond(1, 1, [0, -110], -30), size: 1 },
    ...{ room: [105, 150, 0], foot: [84, 90, 50] },
  },
  brushes: {
    ...{ make: paintbrushes, places: on(-1, 2, [-28, -104]), size: 1.34 },
    ...{ room: [130, 260, 0], foot: [38, 80, 38] },
  },
  easel: {
    ...{ make: easel, places: beyond(-1, 2, [0, -110], -6), size: 1.08 },
    ...{ room: [105, 262, 0], foot: [64, 14, 56] },
  },
  clock: {
    ...{ make: clock, places: on(1, 2, [0, -120]), size: 1.55 },
    ...{ room: [90, 160, 0], foot: [78, 110, 32] },
  },
  teapot: {
    ...{ make: teapot, places: beyond(1, 2, [0, -110]), size: 1.06 },
    ...{ room: [105, 160, 0], foot: [90, 60, 44] },
  },
  ...atop,
}
