import type { Room } from '../bookcase'
import type { Matrix, Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { branch } from './branch'
import { Build } from './build'
import { BORDER, frame, UPRIGHT, WIDE, type Size } from './frame'
import { lake, lanterns } from './lake'
import { paletteArt, type Stone } from './palette'
import type { Brick } from './pieces'
import { pond } from './pond'

/** Today's picture for both, the one for the week, and the reader's own. */
export type Place = 'day' | 'week' | 'own'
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
  private hung: Record<Place, Hung>

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.art = renderer.picture(paletteArt())
    const hang = (name: Place, size: Size, ...parts: Brick[][]): Hung => ({
      size,
      frame: new Build(renderer, name + ' frame', frame(size)),
      parts: parts.map((part, i) => new Build(renderer, name + i, part)),
    })
    this.hung = {
      day: hang(
        'day',
        UPRIGHT,
        branch([[you], [other], both, [other], [you], [other]]),
      ),
      week: hang(
        'week',
        WIDE,
        lake([[other], [you], [other], [you], both, [you], [other], [you]]),
        lanterns(),
      ),
      own: hang('own', UPRIGHT, pond()),
    }
    this.again()
  }

  arrange(room: Room) {
    this.room = room
    for (const [name, { frame, parts }] of Object.entries(this.hung))
      for (const build of [frame, ...parts])
        build.at = room.frames[name as Place].at
  }

  /** The first `of` as many parts, laid or earned. */
  private some(build: Build, laid: number, earned: number, of: number) {
    const part = (n: number) => Math.round((build.count * n) / of)
    build.stand(part(laid), part(earned))
  }

  again() {
    const { day, week, own } = this.hung
    this.some(day.parts[0], 2, 4, 6)
    this.some(week.parts[0], 4, 5, 8)
    this.some(week.parts[1], 3, 4, 7)
    this.some(own.parts[0], 4, 6, 9)
  }

  /** As if nothing, or everything, had been done. */
  empty(place: Place) {
    for (const build of this.hung[place].parts) build.stand(0)
  }
  earnAll(place: Place) {
    for (const build of this.hung[place].parts)
      build.stand(build.laid, build.count)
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

  /** Whether any of it is in the picture, once moved by `model`. */
  private inSight(place: Place, model: Matrix) {
    const { at, unit } = this.room!.frames[place]
    const [across, up] = this.hung[place].size.map(
      (n) => (n / 2 + BORDER) * unit,
    )
    const [x, y, z] = at.map((n, i) => n + model[12 + i]) as Point
    const { eye, width, height } = this.renderer
    const near = eye / (eye - z)
    return (
      Math.abs(x) - across < width / 2 / near &&
      Math.abs(y + up) - up < height / 2 / near
    )
  }

  items(model: Matrix): Item[] {
    const items = (Object.keys(this.hung) as Place[])
      .filter((place) => this.inSight(place, model))
      .flatMap((place) => {
        const { frame, parts } = this.hung[place]
        const { unit } = this.room!.frames[place]
        return [frame, ...parts].flatMap((build) =>
          build.items(model, unit, this.art),
        )
      })
    // What shows through goes last, so that whatever is behind it is there.
    return items.sort((a, b) => Number(!!a.faint) - Number(!!b.faint))
  }
}
