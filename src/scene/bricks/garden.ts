import type { Matrix, Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import type { Room } from '../bookcase'
import { Build } from './build'
import { small, stem } from './flowers'
import { paletteArt, type Stone } from './palette'
import { Builder } from './pieces'
import { bed, frog, made, tower, vase } from './things'

/** Where everything stands, across and forward, counted in studs. */
const spots = {
  frog: [-17.6, 0],
  own: [-13, 3],
  vase: [-7, -1],
  ours: [-1, 2],
  bed: [10.8, 0],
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
  private ours: Build
  private own: Build

  constructor(renderer: Renderer) {
    this.art = renderer.picture(paletteArt())
    const build = (name: string, make: (on: Builder) => void, laid = 1) => {
      const bricks = made('emerald', make)
      return new Build(renderer, name, bricks, Math.round(bricks.length * laid))
    }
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
    this.days = build(
      'days',
      (on) =>
        days.forEach((stones, i) =>
          small(on, [(i - 3) * 2.6, 0.45, 2.6 - Math.abs(i - 3) * 0.3], stones),
        ),
      3 / 7,
    )
    this.week = build(
      'week',
      (on) => {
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
      },
      52 / 155,
    )
    this.frog = build('frog', (on) => frog(on.on([0, 0, 0], [0.38])), 0.5)
    this.ours = build('ours', (on) => tower(on, 6))
    this.own = build('own', (on) => tower(on, 4))
    this.ours.outlined = this.own.outlined = false
  }

  private get all() {
    const { vase, bed, days, week, frog, ours, own } = this
    return { vase, bed, days, week, frog, ours, own }
  }

  arrange(room: Room) {
    this.room = room
    for (const [name, build] of Object.entries(this.all)) {
      const on = name === 'days' || name === 'week' ? 'bed' : name
      const [x, z] = spots[on as keyof typeof spots]
      build.at = this.place(x, z)
    }
  }

  private place(x: number, z: number): Point {
    const { unit, ground, k } = this.room!
    return [x * unit, ground, 40 * k + (z - BACK) * unit]
  }

  /** Uses up a tower: today's flower and the week's go on, or the animal does. */
  use(which: 'ours' | 'own') {
    if (which === 'own') this.frog.grow(this.frog.count)
    else {
      this.days.grow(Math.round((this.days.count * 4) / 7))
      this.week.grow(Math.round((this.week.count * 2) / 3))
    }
  }

  /** All that is left, at once. */
  finish() {
    for (const build of [this.days, this.week, this.frog])
      build.grow(build.count)
  }

  again() {
    const { days, week, frog, ours, own } = this
    days.stand(Math.round((days.count * 3) / 7))
    week.stand(Math.round(week.count / 3))
    frog.stand(Math.round(frog.count / 2))
    ours.stand(ours.count)
    own.stand(own.count)
  }

  /** Whether anything is still on its way. */
  step(ms: number) {
    const { days, week, frog, ours, own } = this
    for (const [pile, builds] of [
      [ours, [days, week]],
      [own, [frog]],
    ] as const) {
      const busy = builds.filter((build) => build.moving)
      if (!busy.length) continue
      const used = Math.min(...busy.map((build) => build.used))
      pile.stand(Math.min(pile.laid, Math.ceil(pile.count * (1 - used))))
      for (const build of busy) build.step(ms)
    }
    return [days, week, frog].some((build) => build.moving)
  }

  items(model: Matrix): Item[] {
    const { unit } = this.room!
    const from = (pile: 'ours' | 'own', to: Build): Point => {
      const [x, z] = spots[pile]
      const at = this.place(x, z)
      const up = this[pile].laid * 1.05
      return [
        (at[0] - to.at[0]) / unit,
        up + (at[1] - to.at[1]) / unit,
        (at[2] - to.at[2]) / unit,
      ]
    }
    const items = Object.values(this.all).flatMap((build) =>
      build.items(
        model,
        unit,
        this.art,
        from(build === this.frog ? 'own' : 'ours', build),
      ),
    )
    // Faint things last, so that whatever stands behind them shows through.
    return items.sort((a, b) => Number(!!a.faint) - Number(!!b.faint))
  }
}
