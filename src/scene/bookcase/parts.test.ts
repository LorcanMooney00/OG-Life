import { describe, expect, it } from 'vitest'
import { buildBookcase } from '../bookcase'
import { place, STRIDE, type Mesh } from '../geometry'
import type { Picture, Renderer } from '../renderer'
import { viewFrom } from '../view'
import { bracketsOf } from './brackets'
import { drawersOf } from './drawers'
import { Parts } from './parts'
import { middleOf } from './sides'

/** So much further than it goes the shelf gives, for whoever pulls it. */
const GIVES = 1 / 12
const wood = {} as Picture

function setUp(width: number, height: number) {
  const eye = 2.3 * Math.max(height, width * 0.62)
  const made = new Map<string, Mesh>()
  const renderer = {
    ...{ width, height, eye },
    solid: (name: string, mesh: Mesh) => void made.set(name, mesh),
    saved: (name: string) => name,
  } as unknown as Renderer
  const room = buildBookcase(renderer)
  const parts = new Parts(renderer)
  parts.arrange(room)
  /** What is drawn of them for a reader who has moved everything like that. */
  const listed = (x: number, y: number, z: number) => {
    const model = place([x, y, z])
    const items = parts.items(model, wood).map(({ solid }) => solid)
    return [...parts.boards(model), ...items] as unknown as string[]
  }
  /** Far enough away for all of it. */
  const back = () => listed(0, 0, -6 * eye)
  return { back, eye, listed, made, parts, room }
}

/** From where to where a mesh goes, to the side, up, and forward. */
function sizeOf({ data }: Mesh) {
  return [0, 1, 2].map((axis) => {
    let [low, high] = [Infinity, -Infinity]
    for (let i = axis; i < data.length; i += STRIDE) {
      low = Math.min(low, data[i])
      high = Math.max(high, data[i])
    }
    return [low, high]
  })
}

describe.each([
  [390, 844],
  [320, 568],
  [412, 915],
  [844, 390],
  [820, 1180],
  [1280, 800],
  [1440, 900],
  [2560, 1300],
])('the bookcase on %i by %i', (width, height) => {
  it('shows only its drawers to a reader in front of the shelves', () => {
    const { listed, room } = setUp(width, height)
    for (const aside of [-1 - GIVES, -1, 0, 1, 1 + GIVES])
      for (const down of [-GIVES, 0, 1, 2, 2 + GIVES]) {
        const [frame, wall, ...more] = listed(...viewFrom(room, [aside, down]))
        expect([frame, wall]).toEqual(['frame', 'wall'])
        const drawers = down < 2 ? [] : ['drawers', 'handles']
        expect(drawers, `at ${aside}, ${down}`).toEqual(
          expect.arrayContaining(more),
        )
      }
  })

  it('is made a little at a time, and all of it before anyone steps back', () => {
    const { back, made, parts } = setUp(width, height)
    let pictures = 0
    while (parts.prepare()) pictures++
    expect(pictures).toBeGreaterThan(0)
    const all = new Map(made)
    expect(back()).toEqual([
      ...['boards', 'planks', 'crown', 'case', 'drawers', 'handles'],
    ])
    expect(new Map(made)).toEqual(all)
  })

  it('is as large as the way to the board reckons with', () => {
    const { back, made, room } = setUp(width, height)
    const { crown, k, rear, under, wide } = room
    back()
    const [[left, right], [, top]] = sizeOf(made.get('crown')!)
    const [, [low], [behind]] = sizeOf(made.get('case')!)
    expect(right * k).toBeCloseTo(wide)
    expect(left * k).toBeCloseTo(-wide)
    expect(top * k).toBeCloseTo(crown)
    // The carving of the brackets goes a hair further.
    expect(Math.abs(low * k - under)).toBeLessThan(k)
    expect(Math.abs(behind * k - rear)).toBeLessThan(k)
  })

  it('has both ends alike, with a bracket under each and under every post', () => {
    const { body } = setUp(width, height).room
    const drawers = drawersOf(body)
    const mirrored = drawers.map(([l, low, r, high]) => [-r, low, -l, high])
    mirrored.reverse().forEach((rect, i) => {
      rect.forEach((n, side) => expect(n).toBeCloseTo(drawers[i][side]))
    })
    const [first, ...others] = bracketsOf(body)
    expect(others.at(-1)).toBeCloseTo(-first)
    expect(others.slice(0, -1)).toEqual(body.posts)
    expect(Math.abs(first + middleOf(body))).toBeLessThan(5)
  })
})
