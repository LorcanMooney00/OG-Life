import { layersOf, type Pictures, type Place } from '../../lib/bricks/pictures'
import type { Room } from '../bookcase'
import type { Matrix, Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { Build } from './build'
import * as designs from './designs'
import { BORDER, UPRIGHT, WIDE } from './frame'

type Hung = {
  frame: Build
  /** What is built in it. The week's picture has its lanterns apart. */
  parts: Build[]
}

const places = Object.keys(layersOf) as Place[]
const sizeOf = (place: Place) => (place === 'week' ? WIDE : UPRIGHT)

/** What the two of them build, in frames around the books. */
export class Gallery {
  private art: Picture
  private renderer: Renderer
  private room: Room | null = null
  private hung = {} as Record<Place, Hung>

  constructor(renderer: Renderer, art: Picture) {
    this.renderer = renderer
    this.art = art
    for (const place of places) {
      const build = (name: string) => new Build(renderer, place + ' ' + name)
      const board = build('frame')
      board.change(designs.board(sizeOf(place)))
      this.hung[place] = { frame: board, parts: layersOf[place].map(build) }
    }
  }

  arrange(room: Room) {
    this.room = room
    for (const place of places) {
      const { frame, parts } = this.hung[place]
      for (const build of [frame, ...parts]) build.at = room.frames[place].at
    }
  }

  /** Shows how far all of them are. What is on its way to its place goes on. */
  show({ day, own, week, stone }: Pictures) {
    const [today] = this.hung.day.parts
    today.change(designs.today(day))
    today.stand(day.laid, day.earned)
    const [mine] = this.hung.own.parts
    mine.change(designs.own(stone))
    mine.stand(own.laid, own.earned)
    const layers = [week.lake, week.lanterns]
    designs.week(week).forEach((design, i) => {
      const part = this.hung.week.parts[i]
      part.change(design)
      part.stand(layers[i].laid, layers[i].earned)
    })
  }

  /** Makes the next one that is still missing, if any. */
  prepare() {
    return places.some((place) => {
      const { frame, parts } = this.hung[place]
      return [frame, ...parts].some((build) => build.prepare())
    })
  }

  /** Shows what is earned, to someone who has just come to look. */
  glow(place: Place) {
    for (const build of this.hung[place].parts) build.glow()
  }

  /** Builds with everything that is earned. */
  grow(place: Place) {
    for (const build of this.hung[place].parts) build.grow()
  }

  /** Whether anything is still moving. */
  step(ms: number) {
    let moving = false
    for (const place of places)
      for (const build of this.hung[place].parts)
        moving = build.step(ms) || moving
    return moving
  }

  /** Whether it is in the picture, once moved by `model`, up to `top` of it. */
  private inSight(place: Place, model: Matrix, top = 1) {
    const { at, unit } = this.room!.frames[place]
    const [across, up] = sizeOf(place).map((n) => (n + 2 * BORDER) * unit)
    const [x, y, z] = at.map((n, i) => n + model[12 + i]) as Point
    const { eye, width, height } = this.renderer
    const [w, h] = [width, height].map((n) => (n / 2 / eye) * (eye - z))
    return Math.abs(x) - across / 2 < w && y < h && y + up * top > -h
  }

  items(model: Matrix): Item[] {
    const items = places.flatMap((place) => {
      const { frame, parts } = this.hung[place]
      const { unit } = this.room!.frames[place]
      return [frame, ...parts]
        .filter(({ top }) => this.inSight(place, model, top))
        .flatMap((build) => build.items(model, unit, this.art))
    })
    // What shows through goes last, so that whatever is behind it is there.
    return items.sort((a, b) => Number(!!a.faint) - Number(!!b.faint))
  }
}
