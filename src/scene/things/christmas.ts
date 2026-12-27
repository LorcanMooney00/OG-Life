import { atop } from './atop'
import {
  bunch,
  ends,
  hooks,
  shortSwag,
  shortSwags,
  swag,
  swags,
} from './christmas/garland'
import { gifts } from './christmas/gifts'
import { around, behind, globe, winter } from './christmas/globe'
import { lantern } from './christmas/lantern'
import { tail } from './christmas/tail'
import { tree } from './christmas/tree'
import { inVase, vase } from './christmas/vase'
import { onCrown, trimming, wreath } from './christmas/wreath'
import { markers } from './jar'
import { beyond, on, type Thing } from './thing'

/** Those at the ends of the shelves are fetched where there is room for them. */
const fetch = () => import('./ends/christmas')

const inGlobe: Omit<Thing, 'make'> = {
  ...{ places: on(1, 1, [0, -145]), size: 1.36, room: [99, 196, 10] },
}
const inWreath: Omit<Thing, 'make'> = {
  ...{ places: onCrown, size: 1, room: [74, 86, 80], set: 'wreath' },
  isAround: true,
}

/** What is on the shelves instead, over Christmas. */
export const christmas: Record<string, Thing> = {
  tree: {
    ...{ make: tree, places: on(-1, 1, [0, -120]), size: 1 },
    ...{ room: [105, 305, 10], foot: [36, 40, 36] },
  },
  nutcracker: {
    ...{ fetch, places: beyond(-1, 0, [0, -120], 34), size: 0.97 },
    ...{ room: [60, 342, 0], foot: [42, 60, 42] },
  },
  train: {
    ...{ fetch, places: beyond(-1, 1, [0, -110]), size: 1 },
    ...{ room: [106, 104, 0], foot: [84, 40, 30] },
  },
  shine: { make: around, ...inGlobe, room: [140, 196, 40] },
  globe: { make: globe, ...inGlobe, set: 'globe', foot: [95, 45, 95] },
  winter: { make: winter, ...inGlobe, set: 'globe' },
  reindeer: {
    ...{ fetch, places: beyond(1, 1, [0, -120], 4), size: 1 },
    ...{ room: [105, 270, 0], foot: [78, 9, 24] },
  },
  gifts: {
    ...{ make: gifts, places: on(-1, 2, [0, -110]), size: 1.14 },
    ...{ room: [120, 180, 10], foot: [92, 90, 50] },
  },
  advent: {
    ...{ fetch, places: beyond(-1, 2, [0, -110]), size: 1 },
    ...{ room: [250, 270, 80], foot: [92, 14, 74] },
  },
  lantern: {
    ...{ make: lantern, places: on(1, 2, [0, -110]), size: 1 },
    ...{ room: [250, 270, 80], foot: [50, 160, 50] },
  },
  candlesticks: {
    ...{ fetch, places: beyond(1, 0, [0, -120]), size: 1 },
    ...{ room: [250, 460, 60], foot: [70, 30, 44] },
  },
  cocoa: {
    ...{ fetch, places: beyond(1, 2, [0, -105]), size: 1 },
    ...{ room: [106, 142, 0], foot: [84, 40, 40] },
  },
  vase: { make: vase, places: inVase, size: 1, room: [110, 190, 45] },
  ...Object.fromEntries(
    [0, 1].map((n) => [
      'swag' + n,
      {
        ...{ make: () => swag(n * 2.3), places: swags(n), size: 1 },
        room: [115, 30, 60],
      },
    ]),
  ),
  short: {
    ...{ make: shortSwag, places: shortSwags, size: 1 },
    room: [60, 30, 45],
  },
  behind: { make: behind, ...inGlobe, isAround: true },
  tail: {
    ...{ make: tail, places: ends, size: 1, room: [34, 22, 135] },
    isAround: true,
  },
  wreath: { make: wreath, ...inWreath },
  trimming: { make: trimming, ...inWreath },
  ...Object.fromEntries(
    [0, 1, 2].map((n) => [
      'bunch' + n,
      {
        ...{ make: () => bunch(n), places: hooks(n), size: 1 },
        room: [40, 20, 70],
      },
    ]),
  ),
  ...markers,
  ...atop,
}
