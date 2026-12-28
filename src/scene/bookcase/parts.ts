import { Mesh, place, type Matrix } from '../geometry'
import { BRASS, WOOD } from '../kinds'
import type { Making } from '../light/nestle'
import type { Item, Picture } from '../item'
import type { Renderer } from '../renderer'
import { matters, type Extent } from '../sight'
import { base } from './base'
import { HIGH, plates } from './bookends'
import { brackets, DOWN } from './brackets'
import { crown, crownOf, edge, frieze, friezeEnd } from './crown'
import { drawers, drawersOf, FRONT } from './drawers'
import { handles, topOn } from './handles'
import { holder } from './holder'
import type { Case } from './joinery'
import { outside, posts } from './sides'

type Make = (mesh: Mesh, body: Case) => void
type Part = Pick<Item, 'kind' | 'colour' | 'grainScale'> & {
  /** What adds up to it. None of it takes long. */
  make: Make[]
  /** Its lower edge and its upper one. */
  spans: (body: Case) => Pick<Extent, 'low' | 'high'>
  /** None of it is in sight from in front of the shelves. */
  isAround?: boolean
  /** Some of it is, so it comes bit by bit, over something plainer. */
  fades?: boolean
}

const parts: Record<string, Part> = {
  crown: {
    make: [crown, edge, frieze, friezeEnd],
    spans: ({ brow }) => ({ low: brow, high: crownOf({ brow }).crown }),
    isAround: true,
    kind: WOOD,
  },
  case: {
    make: [posts, outside, base, brackets, holder],
    spans: ({ foot, brow }) => ({ low: foot - DOWN, high: brow }),
    isAround: true,
    kind: WOOD,
  },
  drawers: {
    make: [drawers],
    spans: ({ low, under }) => ({ low, high: under }),
    kind: WOOD,
  },
  handles: {
    make: [(mesh, body) => handles(mesh, drawersOf(body), FRONT)],
    spans: (body) => ({ low: body.low, high: topOn(drawersOf(body)[0]) }),
    kind: BRASS,
    colour: '#c9b396',
  },
  bookends: {
    make: [plates],
    spans: ({ shelves: [deck] }) => ({ low: deck, high: deck + HIGH }),
    ...{ isAround: true, fades: true },
    kind: BRASS,
    colour: '#a8927a',
  },
}

type Room = {
  k: number
  body: Case
  whole: Record<string, () => Making>
}
/** So long at a time, in milliseconds, things are made while nothing moves. */
const WHILE = 3

/**
 * All that makes a piece of furniture of the shelves: the crown, the last uprights and
 * the ends, the drawers, and what it rests on. The boards come once more, with the shade
 * in the corners that one only sees from further away. Hardly any of it is in sight
 * before the reader steps back, so it is only made once there is time for it, a little
 * at a time, and left out until then.
 */
export class Parts {
  private renderer: Renderer
  private room?: Room
  /** What is still to be made, and what was begun of it. */
  private left = new Map<string, () => Making>()
  private begun = new Map<string, Making>()

  constructor(renderer: Renderer) {
    this.renderer = renderer
  }

  arrange(room: Room) {
    const { body, whole } = room
    this.room = room
    this.begun.clear()
    this.left = new Map(
      Object.entries(parts).map(([name, { make }]) => [
        name,
        () => {
          const mesh = new Mesh()
          return { mesh, steps: make.map((add) => () => add(mesh, body)) }
        },
      ]),
    )
    for (const [name, make] of Object.entries(whole)) this.left.set(name, make)
  }

  /** Makes a little more of one of them. */
  private goOn(name: string) {
    let making = this.begun.get(name)
    if (!making) {
      making = this.left.get(name)!()
      this.begun.set(name, making)
      return
    }
    const step = making.steps.shift()
    if (step) return step()
    this.renderer.solid(name, making.mesh)
    this.begun.delete(name)
    this.left.delete(name)
  }

  /** Makes a little more of all this, and says whether there was any left to make. */
  prepare() {
    if (!this.left.size) return false
    const until = performance.now() + WHILE
    do {
      const [next] = this.left.keys()
      if (next) this.goOn(next)
    } while (this.left.size && performance.now() < until)
    return true
  }

  private get(name: string) {
    while (this.left.has(name)) this.goOn(name)
    return this.renderer.saved(name)
  }

  /** What matters of it to the picture, for a reader who `isBack` from the shelves or for
   * one who isn't, and who has come so much of the way away from them. */
  private shown(model: Matrix, isBack: boolean, away: number) {
    const { k, body } = this.room!
    const wall = { k, rear: body.rear * k }
    const side = (body.end + crownOf(body).reach) * k
    return Object.entries(parts).filter(([, { spans, isAround, fades }]) => {
      if ((isAround && !isBack) || (fades && !away)) return false
      const { low, high } = spans(body)
      const extent = { left: -side, right: side, low: low * k, high: high * k }
      return matters(this.renderer, model, wall, extent)
    })
  }

  /** The boards and the planks behind them. For a reader who has stepped back they are the
   * whole ones, unless those aren't ready: hardly anything would be missing then. */
  boards(isBack: boolean) {
    const { left, renderer } = this
    const isReady = !left.has('boards') && !left.has('planks')
    return (isBack && isReady ? ['boards', 'planks'] : ['frame', 'wall']).map(
      (name) => renderer.saved(name),
    )
  }

  items(model: Matrix, wood: Picture, isBack: boolean, away: number): Item[] {
    const at = place([model[12], model[13], model[14]], this.room!.k)
    return this.shown(model, isBack, away).map(
      ([name, { kind, colour, grainScale, fades }]) => ({
        solid: this.get(name),
        model: at,
        art: kind === WOOD ? wood : undefined,
        ...{ kind, colour, grainScale },
        faint: fades && away < 1 ? away : undefined,
      }),
    )
  }
}
