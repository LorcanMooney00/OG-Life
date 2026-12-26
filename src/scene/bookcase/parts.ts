import { Mesh, place, type Matrix } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { BRASS, WOOD } from '../shaders'
import { base } from './base'
import { brackets } from './brackets'
import { crown } from './crown'
import { drawers, drawersOf, FRONT } from './drawers'
import { DEEP, handles, topOn } from './handles'
import { FASCIA, POST, SHELF, UPRIGHT, type Case } from './joinery'
import { sides } from './sides'

/** What one sees of a plane that faces the reader, so far forward in the case. */
type Sight = (z: number) => Record<'left' | 'right' | 'low' | 'high', number>
type Part = Pick<Item, 'kind' | 'colour' | 'grainScale'> & {
  make: (mesh: Mesh, body: Case) => void
  /** Whether there could be any of it in the picture. */
  shows: (body: Case, seen: Sight) => boolean
}

const parts: Record<string, Part> = {
  crown: {
    make: crown,
    shows: ({ brow }, seen) => seen(FASCIA).high > brow,
    kind: WOOD,
  },
  case: {
    make: (mesh, body) => {
      sides(mesh, body)
      base(mesh, body)
      brackets(mesh, body)
    },
    shows: ({ end, low }, seen) => {
      const { left, right } = seen(UPRIGHT)
      const inner = end - POST
      return right > inner || left < -inner || seen(SHELF).low < low
    },
    kind: WOOD,
  },
  drawers: {
    make: drawers,
    shows: ({ under }, seen) => seen(UPRIGHT).low < under,
    kind: WOOD,
  },
  handles: {
    make: (mesh, body) => handles(mesh, drawersOf(body), FRONT),
    shows: (body, seen) => seen(FRONT + DEEP).low < topOn(drawersOf(body)[0]),
    kind: BRASS,
    colour: '#c9b396',
  },
}

/**
 * All that makes a piece of furniture of the shelves: the crown, the last uprights and
 * the ends, the drawers, and what it rests on. Hardly any of it is in sight before the
 * reader steps back, so it is only made once there is time for it, and left out until
 * then.
 */
export class Parts {
  private renderer: Renderer
  private body?: Case
  private k = 1
  private made = new Set<string>()

  constructor(renderer: Renderer) {
    this.renderer = renderer
  }

  arrange({ k, body }: { k: number; body: Case }) {
    this.k = k
    this.body = body
    this.made.clear()
  }

  private make(name: string) {
    const mesh = new Mesh()
    parts[name].make(mesh, this.body!)
    this.renderer.solid(name, mesh)
    this.made.add(name)
  }

  /** Makes the next one, and says whether there was one to make. */
  prepare() {
    const next = Object.keys(parts).find((name) => !this.made.has(name))
    if (next) this.make(next)
    return !!next
  }

  items(model: Matrix, wood: Picture): Item[] {
    const { renderer, k, body } = this
    const { eye, width, height } = renderer
    const [x, y, z] = model.slice(12, 15)
    const seen: Sight = (at) => {
      const far = (eye - z - at * k) / eye
      const [w, h] = [(width / 2) * far, (height / 2) * far]
      return {
        ...{ left: (-w - x) / k, right: (w - x) / k },
        ...{ low: (-h - y) / k, high: (h - y) / k },
      }
    }
    const shown = Object.entries(parts).filter(([, { shows }]) =>
      shows(body!, seen),
    )
    return shown.map(([name, { kind, colour, grainScale }]) => {
      if (!this.made.has(name)) this.make(name)
      return {
        solid: renderer.saved(name),
        model: place([x, y, z], k),
        art: kind === WOOD ? wood : undefined,
        ...{ kind, colour, grainScale },
      }
    })
  }
}
