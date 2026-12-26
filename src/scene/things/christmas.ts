import { cluster, clusters, swag, swags } from './christmas/garland'
import { gifts } from './christmas/gifts'
import { globe } from './christmas/globe'
import { lantern } from './christmas/lantern'
import { tree } from './christmas/tree'
import { on, type Thing } from './thing'

/** What is on the shelves instead, over Christmas. */
export const christmas: Record<string, Thing> = {
  tree: {
    ...{ make: tree, places: on(-1, 1, [0, -120]), size: 1 },
    ...{ room: [130, 320, 10], foot: [50, 60, 50] },
  },
  globe: {
    ...{ make: globe, places: on(1, 1, [0, -110]), size: 1 },
    ...{ room: [120, 240, 10], foot: [80, 60, 80] },
  },
  gifts: {
    ...{ make: gifts, places: on(-1, 2, [0, -110]), size: 1.14 },
    ...{ room: [120, 180, 10], foot: [92, 90, 50] },
  },
  lantern: {
    ...{ make: lantern, places: on(1, 2, [0, -110]), size: 1 },
    ...{ room: [250, 270, 80], foot: [50, 160, 50] },
  },
  swag: { make: swag, places: swags, size: 1, room: [110, 30, 60] },
  cluster: { make: cluster, places: clusters, size: 1, room: [40, 20, 60] },
}
