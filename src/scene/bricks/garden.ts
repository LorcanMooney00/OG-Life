import type { Matrix } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import type { Room } from '../bookcase'
import { Build } from './build'
import { small, stem } from './flowers'
import { paletteArt, type Stone } from './palette'
import { Builder } from './pieces'
import { bed, frog, made, vase } from './things'

/** Where everything stands, across and forward, counted in studs. */
const spots = {
  frog: [-15.8, 0],
  vase: [-5.2, -1],
  days: [10, 0],
  week: [10, 0],
  bed: [10, 0],
} as const
/** From the front of the shelf to the middle of the things on it. */
const BACK = 9

const days: Stone[][] = [
  ['emerald'],
  ['ruby'],
  ['emerald', 'ruby'],
  ['emerald'],
  ['ruby'],
  ['emerald'],
  ['ruby'],
]

/** What the two of them build, on the shelf below the books. A sample so far. */
export class Garden {
  private art: Picture
  private room: Room | null = null
  private vase: Build
  private bed: Build
  /** The seven small ones, and the one that takes all week. */
  private days: Build
  private week: Build
  private frog: Build

  constructor(renderer: Renderer) {
    this.art = renderer.picture(paletteArt())
    const build = (name: string, make: (on: Builder) => void) =>
      new Build(renderer, name, made('emerald', make))
    this.vase = build('vase', (on) => {
      vase(on)
      const rim = on.on([0, 7.6, 0])
      stem(rim, 'snowdrop', {
        ...{ at: [-1, 0, 1.6], tall: 4, lean: 0.72, side: -1 },
        stone: 'emerald',
      })
      stem(rim, 'snowdrop', {
        ...{ at: [0.9, 0, 1.7], tall: 4, lean: -0.72, side: 1 },
        stone: 'ruby',
      })
      stem(rim, 'tulip', {
        ...{ at: [-0.6, 0, -0.8], tall: 9, lean: 0.38, leaf: [3, -1, 4] },
        stone: 'ruby',
      })
      stem(rim, 'tulip', {
        ...{ at: [-0.9, 0, 0.6], tall: 5, lean: 0.5, leaf: [1.3, -1, 4] },
        stone: 'emerald',
      })
      stem(rim, 'tulip', {
        ...{ at: [0.6, 0, -0.8], tall: 9, lean: -0.4, leaf: [3, 1, 4] },
        stone: 'ruby',
      })
    })
    this.bed = build('bed', bed)
    this.days = build('days', (on) =>
      days.forEach((stones, i) =>
        small(on, [(i - 3) * 2.6, 0.45, 2.6 - Math.abs(i - 3) * 0.3], stones),
      ),
    )
    this.week = build('week', (on) => {
      const leaf = (side: number): [number, number, number] => [2.6, side, 3]
      stem(on, 'hyacinth', {
        ...{ at: [0, 0.45, -1.6], tall: 11, stone: 'ruby' },
      })
      stem(on, 'hyacinth', {
        ...{ at: [3.4, 0.45, -1], tall: 7, leaf: leaf(1), stone: 'emerald' },
      })
      stem(on, 'hyacinth', {
        ...{ at: [-3.4, 0.45, -1], tall: 7, leaf: leaf(-1) },
        stone: 'ruby',
      })
    })
    this.frog = build('frog', (on) => frog(on.on([0, 0, 0], [0.38])))
    this.again()
  }

  private get all() {
    const { vase, bed, days, week, frog } = this
    return { vase, bed, days, week, frog }
  }

  arrange(room: Room) {
    this.room = room
    const { unit, ground, k } = room
    for (const [name, build] of Object.entries(this.all)) {
      const [x, z] = spots[name as keyof typeof spots]
      build.at = [x * unit, ground, 40 * k + (z - BACK) * unit]
    }
  }

  /** The first `of` as many parts, laid or earned. */
  private some(build: Build, laid: number, earned: number, of: number) {
    const part = (n: number) => Math.round((build.count * n) / of)
    build.stand(part(laid), part(earned))
  }

  again() {
    this.some(this.days, 3, 4, 7)
    this.some(this.week, 1, 2, 3)
    this.some(this.frog, 1, 2, 2)
  }

  /** As if everything had been done. */
  earnAll() {
    for (const build of [this.days, this.week, this.frog])
      build.stand(build.laid, build.count)
  }

  glow() {
    for (const build of Object.values(this.all)) build.glow()
  }

  /** Builds with everything that is earned. */
  grow() {
    for (const build of Object.values(this.all)) build.grow()
  }

  /** Whether anything is still moving. */
  step(ms: number) {
    let moving = false
    for (const build of Object.values(this.all))
      moving = build.step(ms) || moving
    return moving
  }

  items(model: Matrix): Item[] {
    const { unit } = this.room!
    const items = Object.values(this.all).flatMap((build) =>
      build.items(model, unit, this.art),
    )
    // Faint things last, so that whatever stands behind them shows through.
    return items.sort((a, b) => Number(!!a.faint) - Number(!!b.faint))
  }
}
