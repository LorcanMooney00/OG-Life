import { albumBinding } from '../../lib/bindings'
import { isChristmas } from '../../lib/season'
import { place, type Matrix, type Mesh, type Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { matters } from '../sight'
import type { Ball } from '../snow/flurry'
import { partOf } from '../snow/pane'
import { Weather } from '../snow/weather'
import { christmas } from './christmas'
import { globeArt } from './christmas/globe/colours'
import { plaqueArt } from './christmas/globe/plaque'
import { faceArt } from './christmas/nutcracker/painted'
import { birchArt } from './christmas/reindeer/grain'
import { dialArt } from './clock'
import { easelArt } from './easel/art'
import { everyday } from './everyday'
import type { Part } from './shapes'
import { glazeArt } from './teapot/glaze'
import type { Place, Room, Thing } from './thing'
import { wirelessArt } from './wireless/art'

const { thick, tall, wide } = albumBinding
/** Pictures that only one thing needs, so they are drawn along with it. */
const drawn: Partial<
  Record<NonNullable<Part['art']>, () => HTMLCanvasElement>
> = {
  ...{ dial: dialArt, wireless: wirelessArt, easel: easelArt },
  ...{ glaze: glazeArt, globe: globeArt, plaque: plaqueArt },
  ...{ face: faceArt, birch: birchArt },
}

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
  /** Those that were in sight already, as they are drawn, and where they are. */
  private stood = new Map<Place, { item: Item; home: Float32Array }[]>()
  /** What time it is on the clock, in minutes. */
  private minute = 0
  /** Whether a part of a set was made for this picture already. */
  private hasMade = false
  private art: Partial<Record<NonNullable<Part['art']>, Picture>>

  constructor(renderer: Renderer, tones: Picture) {
    this.renderer = renderer
    this.art = { tones }
  }

  arrange(room: Room) {
    this.room = room
    this.stood.clear()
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

  /** Whether one of them matters to the picture there, once moved by `model`. */
  private shows(
    thing: Thing,
    { at, larger = 1 }: Place,
    model: Matrix,
    isBack: boolean,
  ) {
    const scale = thing.size * larger * this.room!.k
    const [wide, high, hangs] = thing.room.map((n) => n * scale)
    const [x, y, z] = at
    const extent = {
      ...{ left: x - wide, right: x + wide },
      ...{ low: y - hangs, high: y + high },
    }
    // None goes further back than to either side.
    const back = isBack ? undefined : z - wide
    return matters(this.renderer, model, this.room!, extent, back)
  }

  /** Lets it snow there, for as long as it did not do so yet. */
  private snow(model: Matrix) {
    // One that is only near throws its shadow, but nobody sees it snow in there.
    if (!partOf({ model }, this.renderer, 1)) return
    const { weather } = this
    weather.step(performance.now(), [model[12], model[13], model[14]])
    this.ball = { model, weather }
  }

  /** Puts one of them in its place on the shelf. From picture to picture all of it is
   * only moved along, as there are very many things to work out for it. */
  private stand(
    name: string,
    parts: Omit<Part, 'mesh'>[],
    { at, turn, larger = 1, mirrored }: Place,
    wood: Picture,
  ) {
    const { art, minute, renderer, room, things, weather } = this
    const { size } = things.find((one) => one.name === name)!.thing
    const scale = size * larger * room!.k
    const beside = (by: Point) => at.map((n, i) => n + by[i] * scale) as Point
    const modelOf = ({ hand, snowsAt }: Omit<Part, 'mesh'>) => {
      if (snowsAt) return place(beside(snowsAt), scale)
      if (hand) {
        const round = ((minute / 1440) * hand.turnsADay) % 1
        return place(beside(hand.at), scale, 0, 0, -360 * round)
      }
      const model = place(at, scale, turn)
      if (mirrored) for (let i = 0; i < 3; i++) model[i] *= -1
      return model
    }
    return parts.map((part, i) => {
      const { kind, colour, grainScale, snowsAt } = part
      const model = modelOf(part)
      const item: Item = {
        ...{ model, kind, solid: renderer.saved(name + i) },
        ...(snowsAt
          ? { weather }
          : {
              ...{ colour, grainScale },
              art: part.art === 'wood' ? wood : part.art && art[part.art],
              back: part.art === 'dial' ? art.dial : undefined,
            }),
      }
      return { item, home: model.slice(12, 15) }
    })
  }

  /** All that matters to the picture, also of what is around the shelves for a reader who
   * `isBack` from them. */
  items(model: Matrix, wood: Picture, isBack: boolean): Item[] {
    const { stood } = this
    const day = new Date()
    const minute = day.getHours() * 60 + day.getMinutes()
    // The clock goes on.
    if (minute !== this.minute) stood.clear()
    this.minute = minute
    this.ball = null
    this.hasMade = false
    const items: Item[] = []
    for (const { name, thing, places } of this.things)
      for (const spot of places) {
        if (thing.isAround && !isBack) continue
        if (!this.shows(thing, spot, model, isBack)) continue
        const parts = this.partsOf(name, thing)
        if (!parts) continue
        const all = stood.get(spot) ?? this.stand(name, parts, spot, wood)
        stood.set(spot, all)
        for (const { item, home } of all) {
          for (let i = 0; i < 3; i++)
            item.model[12 + i] = home[i] + model[12 + i]
          if (item.weather) this.snow(item.model)
          if (!item.weather || !this.isApart) items.push(item)
        }
      }
    return items
  }
}
