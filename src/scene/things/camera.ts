import type { Tone } from '../bricks/palette'
import { Mesh, place, type Point } from '../geometry'
import { BRASS, BRICK, PLAIN } from '../shaders'
import { add, curve, tube, type Part } from './shapes'

type Outline = [number, number][]
const METAL = '#c3d3e6'

/** Its body as seen from above, with round ends. */
function plan(half: number, deep: number) {
  return (inset: number): Outline => {
    const r = deep - inset
    const end = (way: number): Outline =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8 - 0.5) * Math.PI + (way < 0 ? Math.PI : 0)
        return [way * (half - deep) + r * Math.cos(a), r * Math.sin(a)]
      })
    return [...end(1), ...end(-1)]
  }
}
/** Stands what was made lying down up again. */
const upright = ([x, y, z]: Point): Point => [x, z, -y]

/** An old camera, with its strap in front of it. */
export function camera(): Part[] {
  const hide = new Mesh()
  const metal = new Mesh()
  const small = new Mesh()
  const layer = (
    mesh: Mesh,
    [low, high]: [number, number],
    grown: number,
    soft: number,
  ) =>
    mesh.slab(
      plan(102 + grown, 27 + grown),
      ...([low, high, soft] as const),
      (x, y) => [x / 90, y / 90],
      upright,
    )
  layer(metal, [0, 11], 1, 2)
  layer(hide, [11, 80], 0, 0.5)
  layer(metal, [80, 106], 1, 3)
  metal.box([-42, 104, -17], [42, 126, 24], 4, 90)

  /** Something round: on top of the camera, or on its front. */
  const knob = (
    mesh: Mesh,
    outline: Outline,
    at: Point,
    { tone, front = false }: { tone?: Tone; front?: boolean } = {},
  ) =>
    add(mesh, (m) => m.lathe(outline, 0, 0, 0, 40), {
      tone,
      to: place(at, 1, 0, front ? 90 : 0),
    })
  const drum = (r: number, h: number): Outline => [
    ...([
      [r - 1, 0],
      [r, 1],
      [r, h - 2],
      [r - 2, h],
    ] as Outline),
    ...([
      [r - 2, h],
      [0, h],
    ] as Outline),
  ]
  knob(metal, drum(15, 11), [-76, 106, 0])
  knob(metal, drum(9, 16), [-76, 106, 0])
  knob(metal, drum(16, 12), [66, 106, -2])
  knob(small, drum(12, 13), [66, 106, -2], { tone: 'hide0' })
  knob(metal, drum(5, 9), [88, 106, 8])

  // The lens, ring by ring, and the glass in it.
  const lens: Point = [0, 48, 26]
  const on = { front: true }
  knob(
    metal,
    [
      [50, 0],
      [50, 7],
      [47, 9],
      [47, 9],
      [30, 9],
    ],
    lens,
    on,
  )
  knob(
    small,
    [
      [43, 8],
      [43, 24],
      [41, 26],
      [30, 26],
    ],
    lens,
    {
      ...on,
      tone: 'hide1',
    },
  )
  knob(
    metal,
    [
      [40, 25],
      [41, 27],
      [41, 33],
      [39, 35],
      [30, 35],
    ],
    lens,
    on,
  )
  knob(
    small,
    [
      [37, 34],
      [37, 46],
      [35, 48],
      [31, 48],
    ],
    lens,
    {
      ...on,
      tone: 'hide0',
    },
  )
  knob(
    metal,
    [
      [33, 47],
      [33, 50],
      [30, 50],
      [29, 47],
    ],
    lens,
    on,
  )
  knob(
    small,
    [
      [30, 48],
      [23, 37],
      [21, 36],
    ],
    lens,
    { ...on, tone: 'hide0' },
  )
  knob(
    small,
    [
      [22, 36],
      [17, 40],
      [10, 42.5],
      [0, 43.5],
    ],
    lens,
    {
      ...on,
      tone: 'glass',
    },
  )
  knob(
    small,
    [
      [11, 42.6],
      [6, 43.6],
      [0, 44],
    ],
    lens,
    { ...on, tone: 'iris' },
  )

  const pane = (from: Point, to: Point, tone: Tone) =>
    add(small, (m) => m.box(from, to, 1, 90), { tone })
  pane([-15, 109, 22], [15, 122, 25], 'hide0')
  pane([-11, 111, 24], [11, 120, 26], 'iris')
  pane([-37, 110, 22], [-23, 121, 25], 'hide0')
  pane([-34, 112, 24], [-26, 119, 26], 'glass')
  pane([24, 110, 22], [37, 121, 25], 'dawn1')

  const strap = curve(
    [
      ...([
        [-103, 88, 2],
        [-124, 70, 10],
        [-126, 20, 34],
      ] as Point[]),
      ...([
        [-96, 4, 66],
        [-30, 3, 84],
        [36, 3, 74],
      ] as Point[]),
      ...([
        [92, 3, 86],
        [130, 5, 56],
        [126, 48, 16],
        [103, 88, 2],
      ] as Point[]),
    ],
    8,
  )
  add(small, (m) => tube(m, strap, 3.4, 6), { tone: 'bark1' })
  // A roll of film beside it.
  const film: Point = [70, 0, 62]
  knob(small, drum(13, 32), film, { tone: 'gold1' })
  knob(small, drum(14, 5), film, { tone: 'hide0' })
  knob(small, drum(14, 4), [70, 31, 62], { tone: 'hide0' })
  knob(small, drum(5, 8), [70, 34, 62], { tone: 'hide0' })
  return [
    { mesh: hide, kind: PLAIN, colour: '#3a2a22' },
    { mesh: metal, kind: BRASS, colour: METAL },
    { mesh: small, kind: BRICK, art: 'tones' },
  ]
}
