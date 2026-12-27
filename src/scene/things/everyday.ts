import { atop } from './atop'
import { paintbrushes } from './brushes'
import { camera } from './camera'
import { clock } from './clock'
import { markers } from './jar'
import { plant } from './plant'
import { beyond, on, type Thing } from './thing'

/** Those at the ends of the shelves are fetched where there is room for them. */
const fetch = () => import('./ends/everyday')

/** What is on the shelves, wherever there is no picture. */
export const everyday: Record<string, Thing> = {
  boat: {
    ...{ fetch, places: beyond(-1, 0, [0, -120], -14), size: 1 },
    ...{ room: [110, 310, 0], foot: [58, 12, 24] },
  },
  telescope: {
    ...{ fetch, places: beyond(1, 0, [0, -120], -40), size: 1 },
    ...{ room: [100, 275, 0], foot: [40, 40, 34] },
  },
  plant: {
    ...{ make: plant, places: on(-1, 1, [4, -112]), size: 1.08 },
    ...{ room: [170, 240, 250], foot: [46, 80, 46] },
  },
  wateringCan: {
    ...{ fetch, places: beyond(-1, 1, [0, -115]), size: 1.1 },
    ...{ room: [105, 190, 0], foot: [60, 60, 40] },
  },
  camera: {
    ...{ make: camera, places: on(1, 1, [0, -96], -14), size: 1.24 },
    ...{ room: [150, 140, 0], foot: [94, 90, 24] },
  },
  wireless: {
    ...{ fetch, places: beyond(1, 1, [0, -110], -30), size: 1 },
    ...{ room: [105, 150, 0], foot: [84, 90, 50] },
  },
  brushes: {
    ...{ make: paintbrushes, places: on(-1, 2, [-28, -104]), size: 1.34 },
    ...{ room: [130, 260, 0], foot: [38, 80, 38] },
  },
  easel: {
    ...{ fetch, places: beyond(-1, 2, [0, -110], -6), size: 1.08 },
    ...{ room: [105, 262, 0], foot: [64, 14, 56] },
  },
  clock: {
    ...{ make: clock, places: on(1, 2, [0, -120]), size: 1.55 },
    ...{ room: [90, 160, 0], foot: [78, 110, 32] },
  },
  teapot: {
    ...{ fetch, places: beyond(1, 2, [0, -110]), size: 1.06 },
    ...{ room: [105, 160, 0], foot: [90, 60, 44] },
  },
  ...markers,
  ...atop,
}
