import { describe, expect, it } from 'vitest'
import { buildBookcase } from '../bookcase'
import { STRAIGHT_AHEAD } from '../eyes'
import { place, STRIDE, type Mesh, type Point } from '../geometry'
import type { Picture } from '../item'
import type { Renderer } from '../renderer'
import { viewFrom } from '../view'
import { bracketsOf } from './brackets'
import { drawersOf } from './drawers'
import { FASCIA, POST, SHELF, UPRIGHT } from './joinery'
import { Parts } from './parts'
import { middleOf } from './sides'

/** So much further than it goes the shelf gives, for whoever pulls it. */
const GIVES = 1 / 12
const wood = {} as Picture

function setUp(width: number, height: number) {
  const eye = 2.3 * Math.max(height, width * 0.62)
  const made = new Map<string, Mesh>()
  const renderer = {
    ...{ ...STRAIGHT_AHEAD, width, height, eye },
    solid: (name: string, mesh: Mesh) => void made.set(name, mesh),
    saved: (name: string) => name,
  } as unknown as Renderer
  const room = buildBookcase(renderer)
  const parts = new Parts(renderer)
  parts.arrange(room)
  /** What is drawn of them for a reader who has moved everything like that. */
  const listed = (moved: Point, isBack = false) => {
    const items = parts.items(place(moved), wood, isBack, isBack ? 1 : 0)
    const names = items.map(({ solid }) => solid)
    return [...parts.boards(isBack), ...names] as unknown as string[]
  }
  /** Far enough away for all of it. */
  const back = () => listed([0, 0, -6 * eye], true)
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

/** Whether something of these meshes is right behind each spot of a grid with so many to
 * either side, for a reader far away. */
function covered(meshes: Mesh[], [x0, y0, x1, y1]: number[], count: number) {
  const seen = new Uint8Array(count * count)
  const [w, h] = [(x1 - x0) / count, (y1 - y0) / count]
  for (const { data, corners } of meshes)
    for (let i = 0; i < corners.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((n) => {
        const at = corners[i + n] * STRIDE
        return [(data[at] - x0) / w - 0.5, (data[at + 1] - y0) / h - 0.5]
      })
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
      if (Math.abs(area) < 1e-9) continue
      const from = [0, 1].map((n) => Math.max(0, Math.min(a[n], b[n], c[n])))
      const to = [0, 1].map((n) => Math.max(a[n], b[n], c[n], 0))
      for (let y = Math.ceil(from[1]); y <= Math.min(count - 1, to[1]); y++)
        for (let x = Math.ceil(from[0]); x <= Math.min(count - 1, to[0]); x++) {
          const [p, q] = [x - a[0], y - a[1]]
          const s = (p * (c[1] - a[1]) - q * (c[0] - a[0])) / area
          const t = (q * (b[0] - a[0]) - p * (b[1] - a[1])) / area
          if (s >= -1e-6 && t >= -1e-6 && s + t <= 1 + 1e-6)
            seen[y * count + x] = 1
        }
    }
  return seen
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
    const { eye, listed, room } = setUp(width, height)
    const { body, k } = room
    for (const aside of [-1 - GIVES, -1, 0, 1, 1 + GIVES])
      for (const down of [-GIVES, 0, 1, 2, 2 + GIVES]) {
        const moved = viewFrom(room, [aside, down])
        const [frame, wall, ...more] = listed(moved)
        expect([frame, wall]).toEqual(['frame', 'wall'])
        const drawers = down < 2 ? [] : ['drawers', 'handles']
        expect(drawers, `at ${aside}, ${down}`).toEqual(
          expect.arrayContaining(more),
        )
        // The crown, the ends and the foot are all out of the picture from there.
        const [x, y, z] = moved
        const seen = (size: number, at: number) =>
          ((size / 2) * (eye - z - at * k)) / eye
        const inner = (body.end - POST) * k
        expect(seen(height, FASCIA) - y).toBeLessThan(body.brow * k)
        expect(seen(width, UPRIGHT) + Math.abs(x)).toBeLessThan(inner)
        expect(seen(height, SHELF) + y).toBeLessThan(-body.low * k)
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
      'bookends',
    ])
    expect(new Map(made)).toEqual(all)
  })

  it('gives the bookends their plates bit by bit, and both the same', () => {
    const { eye, made, parts } = setUp(width, height)
    const away = place([0, 0, -6 * eye])
    const plates = (part: number) =>
      parts
        .items(away, wood, true, part)
        .filter(({ solid }) => String(solid) === 'bookends')
        .map(({ faint }) => faint)
    expect(plates(0)).toEqual([])
    expect(plates(0.4)).toEqual([0.4])
    expect(plates(1)).toEqual([undefined])
    const { data } = made.get('bookends')!
    const half = data.length / 2
    for (let i = 0; i < half; i += STRIDE) {
      const [right, left] = [i, half + i].map((n) => data.subarray(n, n + 9))
      expect(left[0]).toBe(-right[0])
      expect([...left.subarray(1, 3)]).toEqual([...right.subarray(1, 3)])
      // Away from the books, but for a hair at the foot of the bead.
      expect(right[0]).toBeGreaterThan(0)
      expect(right[3]).toBeGreaterThan(-0.1)
      expect(left[3]).toBeCloseTo(-right[3])
    }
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

  it('has no holes that the wall of the room shows through', () => {
    const { made, parts, room } = setUp(width, height)
    while (parts.prepare());
    const { crown, end, foot, k } = room
    const scaled = ({ data, corners }: Mesh) =>
      ({ data: data.map((n) => n * k), corners }) as Mesh
    const all = [
      ...['boards', 'planks'].map((name) => made.get(name)!),
      ...['crown', 'case', 'drawers'].map((name) => scaled(made.get(name)!)),
    ]
    const seen = covered(all, [-end, foot, end, crown], 700)
    expect(seen.indexOf(0)).toBe(-1)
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
