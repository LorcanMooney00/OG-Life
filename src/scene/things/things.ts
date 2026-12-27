import { albumBinding } from '../../lib/bindings'
import { isChristmas } from '../../lib/season'
import { beside, type Edges, type Shelves } from '../bookcase/beside'
import { place, type Matrix, type Mesh, type Point } from '../geometry'
import { PAPER } from '../kinds'
import type { Item, Picture, Renderer } from '../renderer'
import { between, matters } from '../sight'
import type { Ball } from '../snow/flurry'
import { partOf, type InSight } from '../snow/pane'
import { Weather } from '../snow/weather'
import { christmas } from './christmas'
import { everyday } from './everyday'
import type { Part } from './shapes'
import type { Make, Place, Room, Thing } from './thing'

const { thick, tall, wide } = albumBinding

type One = { name: string; thing: Thing; places: Place[] }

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
  /** Where it snows, if that is in sight, and how large that is on the screen. */
  ball: (Ball & InSight & { large: number }) | null = null
  /** All of the snow. */
  flakes?: Mesh
  /** Leaves the snow out of the picture, as it falls on a pane before it. */
  isApart = false
  /** Told once there is more to be made. */
  come = () => {}
  private renderer: Renderer
  private room: (Room & Shelves) | null = null
  /** What may stand before the globe, to its left and to its right. */
  private edges?: Edges
  private season?: Record<string, Thing>
  /** What has a place in this room. */
  private things: One[] = []
  private made = new Map<string, Omit<Part, 'mesh'>[]>()
  /** Those that were in sight already, as they are drawn, and where they are. */
  private stood = new Map<Place, { item: Item; home: Float32Array }[]>()
  /** What time it is on the clock, in minutes. */
  private minute = 0
  /** Whether a part of a set was made for this picture already. */
  private hasMade = false
  /** What makes those that are fetched, by their names. */
  private fetched: Record<string, Make> = {}
  /** The drawings that some of them bring along, and the one that most of them share. */
  private art: Map<Part['art'], Picture>

  constructor(renderer: Renderer, tones: Picture) {
    this.renderer = renderer
    this.art = new Map([['tones', tones]])
  }

  arrange(room: Room & Shelves) {
    this.room = room
    this.edges = undefined
    this.stood.clear()
    this.season = thingsNow()
    this.things = Object.entries(this.season)
      .map(([name, thing]) => ({ name, thing, places: thing.places(room) }))
      .filter(({ places }) => places.length)
    this.fetch()
  }

  /** Has what makes the things at the ends brought here. Without a connection those stay
   * empty, until everything is put in its place the next time. */
  private fetch() {
    const all = this.things.flatMap(({ thing }) => thing.fetch ?? [])
    for (const fetch of new Set(all))
      fetch().then(
        (makers) => {
          Object.assign(this.fetched, makers)
          this.come()
        },
        () => {},
      )
  }

  /** Whether others belong on the shelves by now. */
  get isOld() {
    return this.season !== thingsNow()
  }

  /** Makes all of its parts, if what makes it is here by now. */
  private make({ name, thing }: One) {
    const { renderer, art } = this
    const make = thing.make ?? this.fetched[name]
    const parts = make?.().map(({ mesh, ...part }, i) => {
      if (typeof part.art === 'function' && !art.has(part.art))
        art.set(part.art, renderer.picture(part.art()))
      renderer.solid(name + i, mesh)
      if (part.snowsAt) this.flakes = mesh
      return part
    })
    if (parts) this.made.set(name, parts)
    return parts
  }

  /** Makes the next one, and says whether there was one to make. */
  prepare() {
    return this.things.some((one) => !this.made.has(one.name) && this.make(one))
  }

  /**
   * What it consists of. A shelf that moves would stop for as long as it takes to
   * make a whole set, so each picture makes one part of it. Until the last of them
   * there is nothing to be seen of it, since half of it would flash up.
   */
  private partsOf(one: One) {
    const { name, thing } = one
    const left = this.things.filter(
      (other) =>
        thing.set &&
        other.thing.set === thing.set &&
        !this.made.has(other.name),
    )
    if (left.length && !this.hasMade) {
      const [next] = left.splice(0, 1)
      this.make(next)
      this.hasMade = true
    }
    if (left.length) return
    return this.made.get(name) ?? this.make(one)
  }

  /** Whether one of them matters to the picture there, once moved by `model`. */
  private shows(
    thing: Thing,
    { at, larger = 1 }: Place,
    model: Matrix,
    isBack: boolean,
  ) {
    const scale = thing.size * larger * this.room!.k
    const [out, up, hangs] = thing.room
    const [x, y, z] = at
    const wide = out * scale
    const extent = {
      left: x - wide,
      right: x + wide,
      low: y - hangs * scale,
      high: y + up * scale,
    }
    // None goes further back than to either side.
    const back = isBack ? undefined : z - wide
    return matters(this.renderer, model, this.room!, extent, back)
  }

  /** Lets it snow there, for as long as it did not do so yet, on shelves that are moved by
   * `moved`. */
  private snow(model: Matrix, moved: Matrix) {
    const { renderer, room, weather } = this
    this.edges ??= beside(room!, model[12] - moved[12])
    const free = between(renderer, this.edges, moved)
    // One that is only near throws its shadow, but nobody sees it snow in there.
    const part = partOf({ model, free }, renderer, 1)
    if (!part) return
    weather.step(performance.now(), [model[12], model[13], model[14]])
    const large = Math.max(part.width, part.height)
    this.ball = { model, free, weather, large }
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
      const picture = part.art === 'wood' ? wood : art.get(part.art)
      const model = modelOf(part)
      const item: Item = {
        ...{ model, kind, solid: renderer.saved(name + i) },
        ...(snowsAt
          ? { weather }
          : {
              ...{ colour, grainScale, art: picture },
              // Paper can be seen from behind as well.
              back: kind === PAPER ? picture : undefined,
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
    for (const one of this.things)
      for (const spot of one.places) {
        const { name, thing } = one
        if (thing.isAround && !isBack) continue
        if (!this.shows(thing, spot, model, isBack)) continue
        const parts = this.partsOf(one)
        if (!parts) continue
        const all = stood.get(spot) ?? this.stand(name, parts, spot, wood)
        stood.set(spot, all)
        for (const { item, home } of all) {
          for (let i = 0; i < 3; i++)
            item.model[12 + i] = home[i] + model[12 + i]
          if (item.weather) this.snow(item.model, model)
          if (!item.weather || !this.isApart) items.push(item)
        }
      }
    return items
  }
}
