import { albumBinding } from '../../lib/bindings'
import { isChristmas } from '../../lib/season'
import { place, type Matrix, type Mesh, type Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import type { Ball } from '../snow/flurry'
import { Weather } from '../snow/weather'
import { christmas } from './christmas'
import { globeArt } from './christmas/globe/colours'
import { plaqueArt } from './christmas/globe/plaque'
import { dialArt } from './clock'
import { everyday } from './everyday'
import type { Part } from './shapes'
import type { Place, Room, Thing } from './thing'

const { thick, tall, wide } = albumBinding
/** Pictures that only one thing needs, so they are drawn along with it. */
const drawn: Partial<
  Record<NonNullable<Part['art']>, () => HTMLCanvasElement>
> = { dial: dialArt, globe: globeArt, plaque: plaqueArt }

/** The everyday things are in storage over Christmas. */
const thingsNow = () => (isChristmas(new Date()) ? christmas : everyday)

/** The space each of them takes up on its shelf, and the album. */
export const footprints = (room: Room) => [
  ...Object.values(thingsNow()).flatMap(({ foot, size, places }) =>
    foot
      ? places(room).map(({ at: [x, y, z] }) => {
          const [w, h, d] = foot.map((n) => n * size * room.k)
          const [from, to]: Point[] = [
            [x - w, y, z - d],
            [x + w, y + h, z + d],
          ]
          return { from, to }
        })
      : [],
  ),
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

/** Draws them, wherever they are in sight. */
export class Things {
  readonly weather = new Weather()
  /** Where it snows, if that is in sight, and all of the snow. */
  ball: Ball | null = null
  flakes?: Mesh
  /** Leaves the snow out of the picture, as it falls on a pane before it. */
  isApart = false
  private renderer: Renderer
  private room: Room | null = null
  private season?: Record<string, Thing>
  /** What has a place in this room. */
  private things: { name: string; thing: Thing; places: Place[] }[] = []
  private made = new Map<string, Omit<Part, 'mesh'>[]>()
  /** Whether a part of a set was made for this picture already. */
  private hasMade = false
  private art: Partial<Record<NonNullable<Part['art']>, Picture>>

  constructor(renderer: Renderer, tones: Picture) {
    this.renderer = renderer
    this.art = { tones }
  }

  arrange(room: Room) {
    this.room = room
    this.season = thingsNow()
    this.things = Object.entries(this.season)
      .map(([name, thing]) => ({ name, thing, places: thing.places(room) }))
      .filter(({ places }) => places.length)
  }

  /** Whether others belong on the shelves by now. */
  get isOld() {
    return this.season !== thingsNow()
  }

  private make(name: string, thing: Thing) {
    const { renderer, art } = this
    const parts = thing.make().map(({ mesh, ...part }, i) => {
      const draw = part.art && drawn[part.art]
      if (part.art && draw) art[part.art] ??= renderer.picture(draw())
      renderer.solid(name + i, mesh)
      if (part.snowsAt) this.flakes = mesh
      return part
    })
    this.made.set(name, parts)
    return parts
  }

  /** Makes the next one, and says whether there was one to make. */
  prepare() {
    const next = this.things.find(({ name }) => !this.made.has(name))
    if (next) this.make(next.name, next.thing)
    return !!next
  }

  /**
   * What it consists of. A shelf that moves would stop for as long as it takes to
   * make a whole set, so each picture makes one part of it. Until the last of them
   * there is nothing to be seen of it, since half of it would flash up.
   */
  private partsOf(name: string, thing: Thing) {
    const left = this.things.filter(
      (one) =>
        thing.set && one.thing.set === thing.set && !this.made.has(one.name),
    )
    if (left.length && !this.hasMade) {
      const [next] = left.splice(0, 1)
      this.make(next.name, next.thing)
      this.hasMade = true
    }
    if (left.length) return
    return this.made.get(name) ?? this.make(name, thing)
  }

  /** Lets it snow there, for as long as it did not do so yet. */
  private snow(model: Matrix) {
    const { weather } = this
    weather.step(performance.now(), [model[12], model[13], model[14]])
    return (this.ball = { model, weather })
  }

  items(model: Matrix, wood: Picture): Item[] {
    const { renderer, room, art } = this
    const { eye, width, height } = renderer
    const day = new Date()
    const past = day.getHours() / 24 + day.getMinutes() / 1440
    this.ball = null
    this.hasMade = false
    return this.things.flatMap(({ name, thing, places }) =>
      places.flatMap(({ at: spot, turn, larger = 1, mirrored }) => {
        const at = spot.map((n, i) => n + model[12 + i]) as Point
        const scale = thing.size * larger * room!.k
        const near = eye / (eye - at[2] - 100 * scale)
        const [wide, high, hangs] = thing.room.map((n) => n * scale)
        if (
          (Math.abs(at[0]) - wide) * near > width / 2 ||
          (at[1] - hangs) * near > height / 2 ||
          (at[1] + high) * near < -height / 2
        )
          return []
        const parts = this.partsOf(name, thing)
        if (!parts) return []
        const moved = (by: Point) =>
          at.map((n, axis) => n + by[axis] * scale) as Point
        const placed = place(at, scale, turn)
        if (mirrored) for (const i of [0, 1, 2]) placed[i] *= -1
        return parts.flatMap(
          ({ kind, colour, grainScale, hand, snowsAt, ...part }, i): Item[] => {
            const solid = renderer.saved(name + i)
            if (snowsAt) {
              const ball = this.snow(place(moved(snowsAt), scale))
              return this.isApart ? [] : [{ solid, kind, ...ball }]
            }
            return [
              {
                ...{ solid, kind, colour, grainScale },
                art: part.art === 'wood' ? wood : part.art && art[part.art],
                back: part.art === 'dial' ? art.dial : undefined,
                model: hand
                  ? place(
                      moved(hand.at),
                      scale,
                      0,
                      0,
                      -360 * ((past * hand.turnsADay) % 1),
                    )
                  : placed,
              },
            ]
          },
        )
      }),
    )
  }
}
