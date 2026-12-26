import type { Tone } from '../../bricks/palette'
import type { Mesh } from '../../geometry'
import { add } from '../shapes'
import { aimed } from './aim'
import { turned, type Outline } from './turned'

/** In front of the leather: a ring, and the hood that keeps the light off its glass, with
 * two fine lines around it. */
const outside: Outline = [
  [17.6, 211, 0.4],
  [19.4, 211],
  [19.4, 211],
  [20.4, 212.2],
  [20.4, 213.8],
  [19.4, 215.2, 0.6],
  [19.4, 217.4, 0.6],
  [20.8, 218.6],
  [21, 220.4],
  [21, 224],
  [20.4, 224.6, 0.4],
  [21, 225.2],
  [21, 239.4],
  [20.4, 240, 0.4],
  [21, 240.6],
  [21, 243],
  [21.4, 244.4, 0.7],
  [22.9, 245.4],
  [23.3, 247.2],
  [22.8, 249.2],
  [21.6, 250],
  [20.6, 249.6],
  [20.2, 248.4, 0.5],
]
export const hood = (mesh: Mesh) =>
  turned(mesh, outside, { to: aimed, steps: 32 })

/** What one sees in there: it is black, and the lens has some of the sky in it. */
const pieces: [Tone, Outline][] = [
  [
    'hide0',
    [
      [20.2, 248.4],
      [19.4, 246],
      [18.4, 245.4],
    ],
  ],
  [
    'glass',
    [
      [18.4, 245.4],
      [13, 246.8],
      [7, 247.6],
      [0, 247.9],
    ],
  ],
  [
    'iris',
    [
      [10, 247.4],
      [5, 248],
      [0, 248.2],
    ],
  ],
]
export function inside(mesh: Mesh) {
  for (const [tone, outline] of pieces)
    add(mesh, (m) => turned(m, outline, { to: aimed, steps: 32 }), { tone })
}

/** The front of the lens, blue as coated glass is. It holds half of the evening in it, as
 * the ball of the snow globe does. */
export const lens = (mesh: Mesh) =>
  turned(
    mesh,
    [
      [18.2, 245.8, 0.5],
      [13, 247.4, 0.5],
      [7, 248.3, 0.5],
      [0, 248.7, 0.5],
    ],
    { to: aimed },
  )
