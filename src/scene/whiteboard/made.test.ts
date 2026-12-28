import { describe, expect, it, test } from 'vitest'
import { STRAIGHT_AHEAD } from '../eyes'
import { STRIDE, type Mesh } from '../geometry'
import type { Program } from '../program'
import type { Frame } from '../stage'
import type { Renderer } from '../renderer'
import { SOME_ROOM, type Plan } from '../room/plan'
import { bindShade } from '../room/shade'
import { LEDGE } from './ledge'
import { Inked } from './inked'
import { drawnApart, made } from './made'
import { IN, OUT } from './shapes'
import { Whiteboard } from './whiteboard'

/** Boards as they are on some screens: how large, and how far before the wall. */
const BOARDS: Record<string, [number, number, number]> = {
  'on a phone': [1780, 640, 22],
  'with a long list on it': [1780, 2900, 22],
  'on a large screen': [3400, 830, 30],
}
function planFor([wide, high, before]: [number, number, number]): Plan {
  const { left, top } = SOME_ROOM.board
  const front = SOME_ROOM.wall + before
  const board = { left, right: left + wide, top, foot: top - high, front }
  return { ...SOME_ROOM, board }
}

/** Everything that one corner of a mesh says. */
const cornersOf = ({ data }: Mesh) =>
  Array.from({ length: data.length / STRIDE }, (_, i) => {
    const [x, y, z, a, b, c, u, v, open] = data.subarray(
      i * STRIDE,
      (i + 1) * STRIDE,
    )
    return { x, y, z, n: [a, b, c], u, v, open }
  })

/** How far out the foremost thing is there, or nothing if there is a hole. */
function outAt(meshes: Mesh[], x: number, y: number) {
  let out: number | undefined
  for (const { data, corners } of meshes)
    for (let i = 0; i < corners.length; i += 3) {
      // Without a list for each of them, as there are very many.
      const a = corners[i] * STRIDE
      const b = corners[i + 1] * STRIDE
      const c = corners[i + 2] * STRIDE
      const ax = data[a]
      if (Math.min(ax, data[b], data[c]) > x + 1e-6) continue
      if (Math.max(ax, data[b], data[c]) < x - 1e-6) continue
      const ay = data[a + 1]
      const [bx, by] = [data[b] - ax, data[b + 1] - ay]
      const [cx, cy] = [data[c] - ax, data[c + 1] - ay]
      const area = bx * cy - by * cx
      if (Math.abs(area) < 1e-9) continue
      const s = ((x - ax) * cy - (y - ay) * cx) / area
      const t = (bx * (y - ay) - by * (x - ax)) / area
      if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue
      const z = (i: number) => data[i + 2]
      const here = z(a) + s * (z(b) - z(a)) + t * (z(c) - z(a))
      out = Math.max(out ?? here, here)
    }
  return out
}

const parts = made()

describe.each(Object.entries(BOARDS))('the frame of a board %s', (_, size) => {
  const plan = planFor(size)
  const { board, wall } = plan
  const wood = drawnApart(parts.walnut, plan)
  const brass = drawnApart(parts.brass, plan)
  const [grain, metal] = [wood, brass].map(cornersOf)

  it('says where everything is and which way it faces', () => {
    const wrong = [...grain, ...metal].filter(
      ({ x, y, z, n, u, v, open }) =>
        ![x, y, z, u, v, open].every(Number.isFinite) ||
        !(Math.abs(Math.hypot(...n) - 1) < 0.02) ||
        open < 0,
    )
    expect(wrong).toEqual([])
  })

  it('goes from the wall around the board, and no further than its brass', () => {
    const all = [...grain, ...metal]
    const [across, up, out] = (['x', 'y', 'z'] as const).map((way) => {
      const places = all.map((corner) => corner[way])
      return [Math.min(...places), Math.max(...places)]
    })
    expect(out[0]).toBeCloseTo(wall)
    expect(out[1] - board.front).toBeCloseTo(LEDGE.deep, 0)
    for (const far of [
      board.left - across[0],
      across[1] - board.right,
      up[1] - board.top,
    ]) {
      expect(far).toBeGreaterThan(OUT)
      expect(far).toBeLessThan(OUT + 4)
    }
    expect(board.foot - up[0]).toBeGreaterThan(30)
    expect(board.foot - up[0]).toBeLessThan(34)
  })

  it('has no holes between the wall and the enamel', () => {
    const { left, right, top, foot, front } = board
    // From the edge of the wood to where the enamel begins, on each side, also where
    // it goes into the brass.
    for (let i = 0; i < 16; i++) {
      const far = -OUT + ((i + 0.5) / 16) * (OUT + IN)
      for (const part of [0.012, 0.04, 0.3, 0.97]) {
        const x = left + part * (right - left)
        const y = foot + part * (top - foot)
        for (const [px, py] of [
          [x, top - far],
          [x, foot + far],
          [left + far, y],
          [right - far, y],
        ])
          expect(outAt([wood, brass], px, py), `${px} ${py}`).toBeGreaterThan(
            front,
          )
      }
    }
  })

  it('holds the ledge where pens lie on it', () => {
    const x = board.left + 300
    const high = grain.filter(
      ({ z, n, y }) =>
        z > board.front + LEDGE.from && n[1] > 0.9 && y < board.foot,
    )
    const top = high.filter(({ z }) => z < board.front + LEDGE.lip + 0.5)
    expect(top.length).toBeGreaterThan(0)
    for (const { y } of top) expect(y - board.foot).toBeCloseTo(LEDGE.top, 0)
    expect(outAt([wood], x, board.foot + LEDGE.top - 1)).toBeCloseTo(
      board.front + LEDGE.deep,
      0,
    )
  })

  it('is as large as the light takes it to be', () => {
    const told: Record<string, number[]> = {}
    const gl = {
      uniform3f: (name: string, ...to: number[]) => (told[name] = to),
      ...{ uniform2f: () => {}, uniform4f: () => {} },
    } as unknown as WebGL2RenderingContext
    const program = { at: (name: string) => name } as unknown as Program
    bindShade(gl, program, plan, 'board')
    const box = (i: number) => [told[`boxFrom[${i}]`], told[`boxTo[${i}]`]]
    const [from, to] = box(1)
    // The ledge is a piece of its own, which the number of the piece says.
    const frame = grain.filter(({ u }) => u < 3.5)
    // Its shade begins 1 further in, or that would show outside the round corners.
    expect(Math.min(...frame.map(({ x }) => x))).toBeCloseTo(from[0] - 1, 0)
    expect(Math.max(...frame.map(({ x }) => x))).toBeCloseTo(to[0] + 1, 0)
    expect(Math.max(...frame.map(({ y }) => y))).toBeCloseTo(to[1] + 1, 0)
    expect(Math.max(...frame.map(({ z }) => z))).toBeCloseTo(to[2], 0)
    expect(Math.max(...grain.map(({ z }) => z))).toBeCloseTo(box(2)[1][2], 0)
  })
})

test('is the same at its corners, however large the board is', () => {
  const near = (size: [number, number, number]) => {
    const plan = planFor(size)
    const { right, top, front } = plan.board
    return cornersOf(drawnApart(parts.brass, plan))
      .filter(({ x, y, z }) => x > right - 60 && y > top - 60 && z > front)
      .map(({ x, y, z }) => [x - right, y - top, z - front])
  }
  const [small, large] = [near([1780, 640, 22]), near([3400, 830, 30])]
  expect(small.length).toBeGreaterThan(200)
  expect(large.length).toBe(small.length)
  const off = small.flatMap((place, i) =>
    place.map((n, j) => Math.abs(n - large[i][j])),
  )
  expect(Math.max(...off)).toBeLessThan(0.01)
})

test('is not too much to draw', () => {
  const triangles = [parts.walnut, parts.brass].map(
    ({ corners }) => corners.length / 3,
  )
  expect(triangles[0] + triangles[1]).toBeLessThan(30000)
})

describe.each([
  ['by day', false],
  ['in the evening', true],
] as const)('the board %s', (_, isDark) => {
  /** What each shader asks for, and what it is handed. */
  const shaders: { source: string; handed: Record<string, number[]> }[] = []
  const gl = new Proxy({} as WebGL2RenderingContext, {
    get:
      () =>
      (at?: { i: number; name: string }, ...to: (number | number[])[]) => {
        if (!at) return
        const all = to.flatMap((n) => (typeof n === 'number' ? n : [...n]))
        shaders[at.i].handed[at.name] = all
      },
  })
  const renderer = {
    ...{ solid: () => {}, saved: () => {}, noises: {} },
    materials: new Proxy({}, { get: () => ({ texture: {}, size: [1, 1] }) }),
    stage: {
      ...{ gl, phone: false, canvas: { height: 2532 } },
      ...{ texture: () => {}, shapes: () => {} },
      program: (_: string, source: string) => {
        const i = shaders.push({ source, handed: {} }) - 1
        return { at: (name: string) => ({ i, name }) }
      },
    },
  } as unknown as Renderer
  renderer.inked = new Inked(renderer)
  const painter = new Whiteboard(renderer)
  painter.arrange({ ...planFor([3400, 830, 30]), isDark })
  const camera = Array.from({ length: 16 }, () => 1)
  const frame = {
    ...{ ...STRAIGHT_AHEAD, camera, eye: 1200, width: 390, height: 844 },
  } as unknown as Frame
  painter.draw(frame, [0, 0, 0])

  it('hands each of its shaders every number that it asks for', () => {
    expect(shaders.length).toBe(3)
    for (const { source, handed } of shaders) {
      const names = [...source.matchAll(/uniform (?!sampler)\w+ ([^;]+);/g)]
        .flatMap(([, all]) => all.split(','))
        .flatMap((asked) => {
          const [name, many] = asked.trim().split(/[[\]]/)
          // A list goes over as a whole, or one by one.
          if (!many || handed[name]) return name
          return Array.from({ length: +many }, (_, i) => `${name}[${i}]`)
        })
      expect(names).toContain('beside_')
      for (const name of names) {
        expect(handed[name], name).toBeDefined()
        expect(handed[name].every(Number.isFinite), name).toBe(true)
      }
    }
  })
})
