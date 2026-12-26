import { Mesh, place, type Matrix } from '../geometry'
import type { Making } from '../light/nestle'
import type { Item, Picture, Renderer } from '../renderer'
import { BRASS, WOOD } from '../shaders'
import { base } from './base'
import { brackets } from './brackets'
import { crown, edge, frieze, friezeEnd } from './crown'
import { drawers, drawersOf, FRONT } from './drawers'
import { DEEP, handles, topOn } from './handles'
import { FASCIA, POST, SHELF, UPRIGHT, type Case } from './joinery'
import { outside, posts } from './sides'

/** What one sees of a plane that faces the reader, so far forward in the case. */
type Sight = (z: number) => Record<'left' | 'right' | 'low' | 'high', number>
type Make = (mesh: Mesh, body: Case) => void
type Part = Pick<Item, 'kind' | 'colour' | 'grainScale'> & {
  /** What adds up to it. None of it takes long. */
  make: Make[]
  /** Whether there could be any of it in the picture. */
  shows: (body: Case, seen: Sight) => boolean
}

const parts: Record<string, Part> = {
  crown: {
    make: [crown, edge, frieze, friezeEnd],
    shows: ({ brow }, seen) => seen(FASCIA).high > brow,
    kind: WOOD,
  },
  case: {
    make: [posts, outside, base, brackets],
    shows: ({ end, low }, seen) => {
      const { left, right } = seen(UPRIGHT)
      const inner = end - POST
      return right > inner || left < -inner || seen(SHELF).low < low
    },
    kind: WOOD,
  },
  drawers: {
    make: [drawers],
    shows: ({ under }, seen) => seen(UPRIGHT).low < under,
    kind: WOOD,
  },
  handles: {
    make: [(mesh, body) => handles(mesh, drawersOf(body), FRONT)],
    shows: (body, seen) => seen(FRONT + DEEP).low < topOn(drawersOf(body)[0]),
    kind: BRASS,
    colour: '#c9b396',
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

  private shown(model: Matrix) {
    const { renderer, room } = this
    const { k, body } = room!
    const { eye, width, height } = renderer
    const seen: Sight = (at) => {
      const far = (eye - model[14] - at * k) / eye
      const [w, h] = [(width / 2) * far, (height / 2) * far]
      const [x, y] = [model[12], model[13]]
      return {
        ...{ left: (-w - x) / k, right: (w - x) / k },
        ...{ low: (-h - y) / k, high: (h - y) / k },
      }
    }
    return Object.entries(parts).filter(([, { shows }]) => shows(body, seen))
  }

  /** The boards and the planks behind them. For a reader who has stepped back, so that
   * more comes into sight than from in front of the shelves, they are the whole ones,
   * unless those aren't ready: hardly anything would be missing then. */
  boards(model: Matrix) {
    const { left, renderer } = this
    const isBack = this.shown(model).some(
      ([name]) => name === 'crown' || name === 'case',
    )
    const isReady = !left.has('boards') && !left.has('planks')
    return (isBack && isReady ? ['boards', 'planks'] : ['frame', 'wall']).map(
      (name) => renderer.saved(name),
    )
  }

  items(model: Matrix, wood: Picture): Item[] {
    const at = place([model[12], model[13], model[14]], this.room!.k)
    return this.shown(model).map(([name, { kind, colour, grainScale }]) => ({
      solid: this.get(name),
      model: at,
      art: kind === WOOD ? wood : undefined,
      ...{ kind, colour, grainScale },
    }))
  }
}
