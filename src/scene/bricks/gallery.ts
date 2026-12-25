import type { Stone } from '../../lib/bricks/stones'
import type { Room } from '../bookcase'
import type { Matrix, Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { branch } from './branch'
import { Build } from './build'
import { BORDER, frame, UPRIGHT, WIDE, type Size } from './frame'
import { lake, lanterns, type Mood } from './lake'
import { paletteArt } from './palette'
import type { Brick } from './pieces'
import { pond } from './pond'

/** Today's picture for both, the one for the week, and the reader's own. */
export type Place = 'day' | 'week' | 'own'
/** And the ones from the weeks before. */
type Past = `past${0 | 1 | 2 | 3}`
type Hung = {
  size: Size
  frame: Build
  /** What is built in it. */
  parts: Build[]
}

const [you, other]: Stone[] = ['emerald', 'ruby']
const both = [you, other]

/** What the two of them build, in frames around the books. A sample so far. */
export class Gallery {
  private art: Picture
  private renderer: Renderer
  private room: Room | null = null
  private hung: Record<Place | Past, Hung>

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.art = renderer.picture(paletteArt())
    const hang = (
      name: Place | Past,
      size: Size,
      ...parts: (() => Brick[])[]
    ): Hung => {
      const studs = !name.startsWith('past')
      return {
        size,
        frame: new Build(renderer, name + ' frame', () => frame(size, studs)),
        parts: parts.map((part, i) => new Build(renderer, name + i, part)),
      }
    }
    const week = (name: 'week' | Past, who: Stone[][], mood?: Mood) =>
      hang(name, WIDE, () => lake(who, mood), lanterns)
    this.hung = {
      day: hang('day', UPRIGHT, () =>
        branch([[you], [other], both, [other], [you], [other]]),
      ),
      week: week('week', [
        ...[[other], [you], [other], [you]],
        ...[both, [you], [other], [you]],
      ]),
      own: hang('own', UPRIGHT, pond),
      past0: week('past0', [[you], [other]], 'dawn'),
      past1: week('past1', [[other], [you], both, [you]], 'noon'),
      past2: week('past2', [[you], both, [other], [you]], 'night'),
      past3: week('past3', [[other], [you], [other], [other]]),
    }
    this.again()
  }

  arrange(room: Room) {
    this.room = room
    for (const [name, { frame, parts }] of Object.entries(this.hung))
      for (const build of [frame, ...parts])
        build.at = room.frames[name as Place | Past].at
  }

  /** Makes the next one that is still missing, if any. */
  prepare() {
    return Object.values(this.hung).some(({ frame, parts }) =>
      [frame, ...parts].some((build) => build.prepare()),
    )
  }

  again() {
    const { day, week, own, past2 } = this.hung
    day.parts[0].stand(2 / 6, 4 / 6)
    week.parts[0].stand(4 / 8, 5 / 8)
    week.parts[1].stand(3 / 7, 4 / 7)
    own.parts[0].stand(4 / 9, 6 / 9)
    // A week in which not everything was done stays as it was.
    past2.parts[0].stand(7 / 8)
    past2.parts[1].stand(5 / 7)
  }

  /** As if nothing, or everything, had been done. */
  empty(place: Place) {
    for (const build of this.hung[place].parts) build.stand(0)
  }
  earnAll(place: Place) {
    for (const build of this.hung[place].parts) build.earn()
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
    for (const { parts } of Object.values(this.hung))
      for (const build of parts) moving = build.step(ms) || moving
    return moving
  }

  /** Whether it is in the picture, once moved by `model`, up to `top` of it. */
  private inSight(place: Place | Past, model: Matrix, top = 1) {
    const { at, unit } = this.room!.frames[place]
    const [across, up] = this.hung[place].size.map(
      (n) => (n + 2 * BORDER) * unit,
    )
    const [x, y, z] = at.map((n, i) => n + model[12 + i]) as Point
    const { eye, width, height } = this.renderer
    const [w, h] = [width, height].map((n) => (n / 2 / eye) * (eye - z))
    return Math.abs(x) - across / 2 < w && y < h && y + up * top > -h
  }

  items(model: Matrix): Item[] {
    const items = (Object.keys(this.hung) as (Place | Past)[]).flatMap(
      (place) => {
        const { frame, parts } = this.hung[place]
        const { unit } = this.room!.frames[place]
        return [frame, ...parts]
          .filter(({ top }) => this.inSight(place, model, top))
          .flatMap((build) => build.items(model, unit, this.art))
      },
    )
    // What shows through goes last, so that whatever is behind it is there.
    return items.sort((a, b) => Number(!!a.faint) - Number(!!b.faint))
  }
}
