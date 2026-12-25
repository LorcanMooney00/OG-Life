import {
  layersOf,
  type Picture as Progress,
  type Pictures,
  type Place,
  type Week,
} from '../../lib/bricks/pictures'
import type { Around } from '../around'
import type { Room } from '../bookcase'
import type { Matrix, Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { branch } from './branch'
import { Build } from './build'
import { BORDER, frame, UPRIGHT, WIDE } from './frame'
import { lake, lanterns } from './lake'
import { paletteArt } from './palette'
import { pond } from './pond'
import { robin } from './robin'

/** A place on the shelves for a frame. The small ones are for the weeks before. */
type Spot = keyof Around['frames']
type Hung = {
  frame: Build
  /** What is built in it. The week's picture has its lanterns apart. */
  parts: Build[]
}

const isPlace = (spot: Spot): spot is Place => spot in layersOf
const pasts = ['past0', 'past1', 'past2', 'past3'] as const
const sizeOf = (spot: Spot) =>
  spot === 'day' || spot === 'own' ? UPRIGHT : WIDE

/** The stones of whoever built a picture, by how far up that is. */
function stonesIn({ parts, stones }: Progress) {
  return (share: number) => {
    let up = 0
    const i = parts.findIndex(({ size }) => (up += size) > share)
    // Further up there is nothing to see yet.
    return stones[i] ?? stones.at(-1) ?? ['emerald']
  }
}

/** Two pictures with the same of these are built with the same bricks. */
const kindOf = ({ parts, stones }: Progress) =>
  JSON.stringify([parts.map(({ size }) => size), stones])

/** What the two of them build, in frames around the books. */
export class Gallery {
  private art: Picture
  private renderer: Renderer
  private room: Room | null = null
  private hung = {} as Record<Spot, Hung>
  /** The frames there is something for. */
  private spots: Spot[] = []

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.art = renderer.picture(paletteArt())
    for (const spot of ['day', 'week', 'own', ...pasts] as const) {
      const build = (name: string) => new Build(renderer, spot + ' ' + name)
      this.hung[spot] = {
        frame: build('frame'),
        parts: layersOf[isPlace(spot) ? spot : 'week'].map(build),
      }
      // A stud would be too small to see on the ones further away.
      this.hung[spot].frame.change('frame', () =>
        frame(sizeOf(spot), isPlace(spot)),
      )
    }
  }

  arrange(room: Room) {
    this.room = room
    for (const [spot, { frame, parts }] of Object.entries(this.hung))
      for (const build of [frame, ...parts])
        build.at = room.frames[spot as Spot].at
  }

  /** Shows how far all of them are. What is on its way to its place goes on. */
  show({ day, own, week, past, stone }: Pictures) {
    const [today] = this.hung.day.parts
    today.change(kindOf(day), () => branch(stonesIn(day)))
    today.stand(day.laid, day.earned)
    const [mine] = this.hung.own.parts
    mine.change(stone, stone === 'ruby' ? robin : pond)
    mine.stand(own.laid, own.earned)
    this.showWeek('week', week)
    past.forEach((week, i) => this.showWeek(pasts[i], week))
    // The next empty one is there already, for this week.
    const next = pasts.slice(past.length, past.length + 1)
    for (const spot of next)
      for (const build of this.hung[spot].parts) build.stand(0)
    this.spots = ['day', 'week', 'own', ...pasts.slice(0, past.length), ...next]
  }

  private showWeek(spot: Spot, { number, lake: view, lanterns: lit }: Week) {
    const [water, lights] = this.hung[spot].parts
    water.change(number + kindOf(view), () => lake(stonesIn(view), number))
    lights.change('lanterns', lanterns)
    // A week that is over has no bricks waiting any more.
    const now = spot === 'week'
    water.stand(now ? view.laid : view.earned, view.earned)
    lights.stand(now ? lit.laid : lit.earned, lit.earned)
  }

  /** Makes the next one that is still missing, if any. */
  prepare() {
    return this.spots.some((spot) => {
      const { frame, parts } = this.hung[spot]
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
    for (const spot of this.spots)
      for (const build of this.hung[spot].parts)
        moving = build.step(ms) || moving
    return moving
  }

  /** Whether it is in the picture, once moved by `model`, up to `top` of it. */
  private inSight(spot: Spot, model: Matrix, top = 1) {
    const { at, unit } = this.room!.frames[spot]
    const [across, up] = sizeOf(spot).map((n) => (n + 2 * BORDER) * unit)
    const [x, y, z] = at.map((n, i) => n + model[12 + i]) as Point
    const { eye, width, height } = this.renderer
    const [w, h] = [width, height].map((n) => (n / 2 / eye) * (eye - z))
    return Math.abs(x) - across / 2 < w && y < h && y + up * top > -h
  }

  items(model: Matrix): Item[] {
    const items = this.spots.flatMap((spot) => {
      const { frame, parts } = this.hung[spot]
      const { unit } = this.room!.frames[spot]
      return [frame, ...parts]
        .filter(({ top }) => this.inSight(spot, model, top))
        .flatMap((build) => build.items(model, unit, this.art))
    })
    // What shows through goes last, so that whatever is behind it is there.
    return items.sort((a, b) => Number(!!a.faint) - Number(!!b.faint))
  }
}
