import type { Tone } from '../../../bricks/palette'
import { STRIDE, type Matrix, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { block } from '../block'
import { ribbon } from '../ribbon'
import { bow } from './bow'
import { dots } from './dots'

type Looks = {
  paper: Tone
  silk: [outside: Tone, inside: Tone]
  /** The colour of the dots on it, if it has any. */
  dotted?: Tone
}
/** Half as wide as its ribbon. */
const WIDE = 2

/** A present so small that only its ribbon and its bow are to be seen of it. */
export function present(
  mesh: Mesh,
  [w, h, d]: Point,
  { paper, silk, dotted, to }: Looks & { to: Matrix },
) {
  const draw = (m: Mesh) => {
    const start = m.data.length
    add(
      m,
      (one) =>
        block(one, [-w / 2, 0, -d / 2], [w / 2, h, d / 2], {
          ...{ round: 1.2, cells: [2, 3, 2] },
        }),
      { tone: paper },
    )
    // Its foot is in the wagon, where hardly any light gets to.
    for (let i = start; i < m.data.length; i += STRIDE)
      m.data[i + 8] = 0.3 + 0.7 * Math.min(1, m.data[i + 1] / (h * 0.75))
    if (dotted) add(m, (one) => dots(one, [w, h, d]), { tone: dotted })
    const [x, z] = [w / 2 + 0.5, d / 2 + 0.5]
    const lay = (line: Point[], half: Point) =>
      ribbon(m, line, {
        ...{ half: () => half, tones: [silk[0]], hollow: 0.2, columns: 1 },
      })
    lay(
      [
        [0, 0, z],
        [0, h - 0.8, z],
        [0, h + 0.5, z - 1.3],
        [0, h + 0.5, 1.3 - z],
      ],
      [WIDE, 0, 0],
    )
    const y = h * 0.66
    lay(
      [
        [x, y, 2 - z],
        [x, y, z - 1.2],
        [x - 1.2, y, z],
        [1.2 - x, y, z],
        [-x, y, z - 1.2],
      ],
      [0, WIDE, 0],
    )
    bow(m, h, d, silk)
  }
  add(mesh, draw, { to })
}
