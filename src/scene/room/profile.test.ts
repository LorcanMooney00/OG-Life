import { describe, expect, it } from 'vitest'
import { Mesh, rectangle, STRIDE } from '../geometry'
import { openness, placesOf, QUARTER, type Pair, type Spot } from './outline'
import { mould } from './profile'

/** Everything that one corner of a mesh says. */
function cornersOf({ data }: Mesh) {
  return Array.from({ length: data.length / STRIDE }, (_, i) => {
    const [x, y, z, a, b, c, u, v, open] = data.subarray(
      i * STRIDE,
      (i + 1) * STRIDE,
    )
    return { p: [x, y, z], n: [a, b, c], u, v, open }
  })
}
/** A strip with square sides, 20 across and 10 out. */
const STRIP: Spot[] = [
  [0, 0],
  [0, 10],
  [20, 10],
  [20, 0],
]

describe('the outline of a moulding', () => {
  it('goes around what swells and what is hollow in a true circle', () => {
    const swells = placesOf([
      [0, 0, QUARTER],
      [10, 10],
    ])
    for (const { at, way } of swells) {
      expect(Math.hypot(at[0] - 10, at[1])).toBeCloseTo(10)
      expect(way[0] * (at[0] - 10) + way[1] * at[1]).toBeCloseTo(10)
    }
    const hollow = placesOf([
      [0, 0, -QUARTER],
      [10, 10],
    ])
    for (const { at } of hollow)
      expect(Math.hypot(at[0], at[1] - 10)).toBeCloseTo(10)
  })

  it('wears its edges off, and stays inside of them', () => {
    const places = placesOf(STRIP, 2)
    for (const { at, way } of places) {
      expect(Math.hypot(...way)).toBeCloseTo(1)
      expect(at[0]).toBeGreaterThanOrEqual(-1e-9)
      expect(at[1]).toBeLessThanOrEqual(10 + 1e-9)
    }
    // There is no edge any more that has two places.
    for (let i = 1; i < places.length; i++) {
      const [a, b] = [places[i - 1].way, places[i].way]
      expect(a[0] * b[0] + a[1] * b[1]).toBeGreaterThan(0.95)
    }
  })

  it('is one smooth curve along many spots, but for an edge that is meant', () => {
    // Around the half of a circle, with a corner at the end of it.
    const spots = Array.from({ length: 9 }, (_, i): Spot => {
      const a = Math.PI * (1 - i / 8)
      return [Math.cos(a) * 20, Math.sin(a) * 20]
    })
    const [last] = spots.slice(-1)
    const places = placesOf([...spots, last, [40, 0]], 99)
    const turns = places.slice(1).map(({ way: [a, b] }, i) => {
      const [c, d] = places[i].way
      return Math.acos(Math.min(1, a * c + b * d))
    })
    expect(turns.filter((turn) => turn > 0.25)).toHaveLength(1)
    for (const { at, way } of places)
      if (at[0] < 18) {
        const far = Math.hypot(...at)
        expect(far).toBeGreaterThan(18.5)
        // The first of all begins as straight as the way to the next spot is.
        expect((way[0] * at[0] + way[1] * at[1]) / far).toBeGreaterThan(0.98)
      }
  })

  it('knows how much light a corner takes', () => {
    const wall: Pair[] = [
      [0, 0],
      [0, 30],
    ]
    const at = (x: number) => openness({ at: [x, 0], way: [0, 1] }, [wall])
    // Half of all is behind it right beside it, and next to nothing far away.
    expect(at(0.001)).toBeCloseTo(0.5, 2)
    expect(at(30)).toBeCloseTo(0.5 + Math.SQRT1_2 / 2)
    expect(at(9000)).toBeCloseTo(1, 3)
    expect(placesOf(STRIP).every(({ open }) => open === 1)).toBe(true)
  })

  it('has more places where the light changes', () => {
    const flat = placesOf([
      [0, 30],
      [0.001, 0],
      [200, 0],
    ]).filter(({ way }) => way[1] > 0.99)
    expect(flat.length).toBeGreaterThan(4)
    for (let i = 1; i < flat.length; i++)
      expect(flat[i].open).toBeGreaterThan(flat[i - 1].open)
  })
})

describe('a moulding along a path', () => {
  it('meets in mitres around a frame', () => {
    const mesh = mould(new Mesh(), STRIP, rectangle(0, 0, 200, 100, 0), {
      z: 5,
      closed: true,
    })
    const all = cornersOf(mesh)
    // Six places, at either end of four sides.
    expect(all.length).toBe(48)
    for (const { p, n } of all) {
      const [x, y, z] = p
      const edge = Math.min(x, 200 - x, y, 100 - y)
      expect(Math.min(Math.abs(edge), Math.abs(edge - 20))).toBeCloseTo(0)
      expect([5, 15]).toContain(z)
      expect(Math.hypot(...n)).toBeCloseTo(1)
      // The outer side faces out, the inner one into the frame.
      if (!n[2] && !edge) {
        const out = [
          x === 0 ? -1 : x === 200 ? 1 : 0,
          y === 0 ? -1 : y === 100 ? 1 : 0,
        ]
        expect(n[0] * out[0] + n[1] * out[1]).toBeCloseTo(1)
      }
    }
  })

  it('runs its grain along the wood without a bend at the mitre', () => {
    const mesh = mould(new Mesh(), STRIP, rectangle(0, 0, 200, 100, 0), {
      closed: true,
      grain: [10, 10],
    })
    const [first] = [cornersOf(mesh).slice(0, 12)]
    for (const { p, u } of first) expect(u).toBeCloseTo(p[0] / 10)
  })

  it('is lit as something round where the path hardly turns', () => {
    const round: Pair[] = Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * (1 - i / 12)
      return [Math.cos(a) * 50, Math.sin(a) * 50]
    })
    const mesh = mould(
      new Mesh(),
      [
        [0, 0],
        [0, 5],
      ],
      round,
    )
    for (const { p, n } of cornersOf(mesh)) {
      const far = Math.hypot(p[0], p[1])
      if (Math.abs(p[1]) > 1)
        expect(Math.abs(n[0] * p[0] + n[1] * p[1]) / far).toBeCloseTo(1)
    }
  })

  it('closes its ends, also those of a hollow outline', () => {
    const hollow: Spot[] = [
      [0, 0],
      [0, 10],
      [5, 10, -1],
      [15, 10],
      [20, 10],
      [20, 0],
    ]
    const path: Pair[] = [
      [0, 0],
      [100, 0],
    ]
    const without = mould(new Mesh(), hollow, path)
    const mesh = mould(new Mesh(), hollow, path, { ends: true })
    const { data, corners } = mesh
    const spot = (i: number) => data.slice(corners[i] * STRIDE)
    let area = 0
    for (let i = without.corners.length; i < corners.length; i += 3) {
      const [a, b, c] = [spot(i), spot(i + 1), spot(i + 2)]
      expect(Math.abs(a[3])).toBe(1)
      expect(a[0]).toBe(a[3] > 0 ? 100 : 0)
      area +=
        Math.abs(
          (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
        ) / 2
    }
    // Both ends, without the half circle that is cut out, give or take its corners.
    expect(area / 2).toBeGreaterThan(200 - (Math.PI * 25) / 2)
    expect(area / 2).toBeLessThan(200 - (Math.PI * 25) / 2 + 2)
  })
})
