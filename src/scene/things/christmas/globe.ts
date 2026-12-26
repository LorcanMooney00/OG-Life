import { Mesh, place, STRIDE, type Point } from '../../geometry'
import { BRASS, BRICK, GLASS, GLOW, PLAIN, WOOD } from '../../shaders'
import { add, type Part } from '../shapes'
import { flakes } from './village/flakes'
import { AROUND } from './village/ground'
import { village } from './village/village'

/** The glass: its middle above the shelf, and how large it is. */
const MIDDLE: Point = [0, 121, 0]
const RADIUS = 95
/** Where the foot holds it, from its middle. */
const HELD = -70

/** The foot, turned on a lathe: from the shelf up, as radius and height. */
const foot: [number, number][] = [
  [80, 0],
  [83, 1.5],
  [84, 5],
  [83, 9],
  [79, 11.5],
  [76.5, 12],
  [76.5, 14],
  [79, 15.5],
  [80, 19],
  [79, 23],
  [75, 28],
  [71, 34],
  [69, 40],
  [68.6, 45],
  [66, 46.5],
  [60, 46.5],
]
const ring: [number, number][] = [
  [67, 46],
  [69.4, 46.6],
  [70.4, 48.6],
  [69.4, 50.8],
  [67, 51.6],
  [65.4, 52.8],
  [64.4, 53],
  [60, 51],
]

/** Walnut, with its grain running around it. */
function walnut() {
  const mesh = new Mesh()
  // The ends of the grain meet at the back.
  const to = place([0, 0, 0], 1, 180)
  add(mesh, (m) => m.lathe(foot, 0, 0, 0, AROUND), { to })
  const { data } = mesh
  for (let i = 0; i < data.length; i += STRIDE) {
    data[i + 6] = data[i + 6] * 0.7 + 0.2
    data[i + 7] = data[i + 7] * 0.16 + 0.35
  }
  return mesh
}

function ball() {
  const from = Math.asin(HELD / RADIUS)
  const outline = Array.from({ length: 19 }, (_, i): [number, number] => {
    const a = from + (i / 18) * (Math.PI / 2 - from)
    return [Math.cos(a) * RADIUS, Math.sin(a) * RADIUS]
  })
  return new Mesh().lathe(outline, ...MIDDLE, AROUND)
}

/** A snow globe with a house in it, whose lights are on. */
export function globe(): Part[] {
  const { small, snow, shine } = village(MIDDLE)
  const white = { kind: PLAIN, colour: '#f0f4ff', grainScale: 0 }
  return [
    { mesh: walnut(), kind: WOOD, art: 'wood', colour: '#d9b694' },
    {
      mesh: new Mesh().lathe(ring, 0, 0, 0, AROUND),
      ...{ kind: BRASS, colour: '#c9b396' },
    },
    { mesh: small, kind: BRICK, art: 'tones' },
    { mesh: snow, ...white },
    { mesh: flakes(90, 13), ...white, whirl: MIDDLE },
    { mesh: shine, kind: GLOW, colour: '#ffb04f', grainScale: 0 },
    { mesh: ball(), kind: GLASS },
  ]
}
