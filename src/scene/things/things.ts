import { albumBinding } from '../../lib/bindings'
import type { Around } from '../around'
import { paletteArt } from '../bricks/palette'
import { place, type Matrix, type Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { paintbrushes } from './brushes'
import { camera } from './camera'
import { clock, dialArt } from './clock'
import { plant } from './plant'
import type { Part } from './shapes'

type Thing = {
  make: () => Part[]
  /** Left or right, and which shelf: 1 is right below the books. */
  spot: [side: number, row: number]
  /** How far from the middle and from the front, how large, and how turned. */
  at: [x: number, z: number]
  size: number
  turn?: number
  /** Half its width, its height, and how far it hangs down. */
  room: [wide: number, high: number, hangs: number]
  /** What of it stands on the shelf, for the shade around its foot. */
  foot: [wide: number, high: number, deep: number]
}

const things: Record<string, Thing> = {
  plant: {
    ...{ make: plant, spot: [-1, 1], at: [4, -112], size: 1.08 },
    ...{ room: [170, 240, 250], foot: [46, 80, 46] },
  },
  camera: {
    ...{ make: camera, spot: [1, 1], at: [0, -96], size: 1.24, turn: -14 },
    ...{ room: [150, 140, 0], foot: [94, 90, 24] },
  },
  brushes: {
    ...{ make: paintbrushes, spot: [-1, 2], at: [-28, -104], size: 1.34 },
    ...{ room: [130, 260, 0], foot: [38, 80, 38] },
  },
  clock: {
    ...{ make: clock, spot: [1, 2], at: [0, -120], size: 1.55 },
    ...{ room: [90, 160, 0], foot: [78, 110, 32] },
  },
}
const { thick, tall, wide } = albumBinding
type Room = { k: number } & Pick<Around, 'side' | 'rows' | 'album'>

const spotOf = ({ spot, at }: Thing, { k, side, rows }: Room): Point => [
  spot[0] * side + at[0] * k,
  rows[spot[1]].y,
  at[1] * k,
]

/** The space each of them takes up on its shelf, and the album. */
export const footprints = (room: Room) => [
  ...Object.values(things).map((thing) => {
    const [x, y, z] = spotOf(thing, room)
    const [w, h, d] = thing.foot.map((n) => n * thing.size * room.k)
    const [from, to]: Point[] = [
      [x - w, y, z - d],
      [x + w, y + h, z + d],
    ]
    return { from, to }
  }),
  albumFoot(room),
]

/** It leans back, so it takes up a little more than it is thick. */
function albumFoot({ k, album: [x, y, z] }: Room) {
  const [w, h, d] = [wide / 2, tall, 1.6 * thick].map((n) => n * k)
  const [from, to]: Point[] = [
    [x - w, y, z - d],
    [x + w, y + h, z],
  ]
  return { from, to }
}

/** What people put on their shelves, wherever there is no picture. */
export class Things {
  private renderer: Renderer
  private room: Room | null = null
  private made = new Map<string, Part[]>()
  private art: Partial<Record<NonNullable<Part['art']>, Picture>> = {}

  constructor(renderer: Renderer) {
    this.renderer = renderer
  }

  arrange(room: Room) {
    this.room = room
  }

  private make(name: string) {
    const { renderer, art } = this
    art.tones ??= renderer.picture(paletteArt())
    const parts = things[name].make()
    if (parts.some((part) => part.art === 'dial'))
      art.dial ??= renderer.picture(dialArt())
    parts.forEach(({ mesh }, i) => renderer.solid(name + i, mesh))
    this.made.set(name, parts)
    return parts
  }

  /** Makes the next one, and says whether there was one to make. */
  prepare() {
    const next = Object.keys(things).find((name) => !this.made.has(name))
    if (next) this.make(next)
    return !!next
  }

  items(model: Matrix, wood: Picture): Item[] {
    const { renderer, room, art } = this
    const { eye, width, height } = renderer
    return Object.entries(things).flatMap(([name, thing]) => {
      const at = spotOf(thing, room!).map((n, i) => n + model[12 + i]) as Point
      const scale = thing.size * room!.k
      const near = eye / (eye - at[2] - 100 * scale)
      const [wide, high, hangs] = thing.room.map((n) => n * scale)
      if (
        (Math.abs(at[0]) - wide) * near > width / 2 ||
        (at[1] - hangs) * near > height / 2 ||
        (at[1] + high) * near < -height / 2
      )
        return []
      const parts = this.made.get(name) ?? this.make(name)
      const day = new Date()
      const past = day.getHours() / 24 + day.getMinutes() / 1440
      return parts.map(
        ({ kind, colour, grainScale, hand, ...part }, i): Item => ({
          ...{ solid: renderer.saved(name + i), kind, colour, grainScale },
          art: part.art === 'wood' ? wood : part.art && art[part.art],
          back: part.art === 'dial' ? art.dial : undefined,
          model: hand
            ? place(
                at.map((n, axis) => n + hand.at[axis] * scale) as Point,
                ...([
                  scale,
                  0,
                  0,
                  -360 * ((past * hand.turnsADay) % 1),
                ] as const),
              )
            : place(at, scale, thing.turn),
        }),
      )
    })
  }
}
