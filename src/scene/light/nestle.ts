import { bindings } from '../../lib/bindings'
import { STRIDE, type Mesh, type Point } from '../geometry'
import { openness, type Block, type Print } from './crowd'
import { tile } from './tile'

/** How much light the books throw back at the wall, right above them. */
const THROWN = 4

// Sizes are for a 390-wide shelf.
/** Things further off than this take no light. */
const REACH = 130
const TIGHT = 14
/** Where to work out the light around an edge. It changes fastest close in. From far
 * away fewer of them will do. */
const STEPS = [0, 12, 34, 80, 160]
const STEPS_FAR = [0, 14, 48, 130, Infinity]

/** What is made bit by bit, as all of it at once takes too long for one picture. */
export type Making = { mesh: Mesh; steps: (() => void)[] }
type Step = Making['steps'][number]

type Crowd = {
  blocks: Block[]
  k: number
  /** How far from the middle the reader can see from in front of the shelves. Without
   * this they may be anywhere in the room. */
  view?: number[]
  /** For boards laid side by side: how much light gets down between them. */
  seam?: number
}

/** Finds where the light on a block changes, and how open each of its sides is. */
function study({ from, to }: Block, { blocks, k, view, seam }: Crowd) {
  const cuts: number[][] = [[], [], []]
  const add = (axis: number, at: number, step: number) => {
    const edge = view?.[axis] ?? Infinity
    if (at <= from[axis] || at >= Math.min(to[axis], edge)) return
    // Below the screen only shows in passing, as the shelf rises.
    if (at < -edge && (axis === 0 || step < 34)) return
    // Light changes slowly further out, and boards are seen almost from
    // their edge, so both need fewer lines.
    const room = Math.max(axis === 2 ? 32 : 6, step * 0.4) * k
    if (cuts[axis].every((other) => Math.abs(other - at) >= room))
      cuts[axis].push(at)
  }
  /** How a side is lit, and whether it shows at rest or only for a moment. */
  const side = (axis: number, up: boolean) => {
    const face = (up ? to : from)[axis]
    const way = up ? 1 : -1
    if (axis < 2 && seam !== undefined) return { shown: 0, open: () => seam }
    // Who looks from the middle never sees the far sides, but whoever goes along the
    // wall does, and an underside shows while the shelf rises out of sight.
    const isBeside = axis === 0 && !view
    const shown = axis === 2 ? up : isBeside || face * way < 0
    const edge = view?.[1] ?? Infinity
    const brief = axis === 1 && (shown ? face < -edge : !up)
    if (!shown && !brief) return { shown: 0, open: () => 1 }
    const [n, m] = [(axis + 1) % 3, (axis + 2) % 3]
    const prints: Print[] = []
    for (const block of blocks) {
      const near = ((up ? block.from : block.to)[axis] - face) * way
      const far = ((up ? block.to : block.from)[axis] - face) * way
      if (far < 0.01 || near > 40 * k) continue
      const print = {
        // Drawn in a hair, so a spot right on the edge counts as outside.
        x0: block.from[n] + 0.05,
        y0: block.from[m] + 0.05,
        x1: block.to[n] - 0.05,
        y1: block.to[m] - 0.05,
        out: Math.min(far, REACH * k),
        gap: Math.max(0, near),
        ...{ quiet: block.quiet, near: block.near },
      }
      const off = Math.max(
        print.x0 - to[n],
        from[n] - print.x1,
        print.y0 - to[m],
        from[m] - print.y1,
      )
      if (off > 4 * print.out) continue
      const covered =
        near < 0.01 &&
        print.x0 - from[n] < 1 &&
        to[n] - print.x1 < 1 &&
        print.y0 - from[m] < 1 &&
        to[m] - print.y1 < 1
      if (covered) return { shown: 0, open: () => 1 }
      prints.push(print)
    }
    if (!brief)
      STEPS.forEach((close, i) => {
        for (const { x0, y0, x1, y1, out, gap, quiet, near } of prints) {
          const step = view || near ? close : STEPS_FAR[i]
          // What does not touch the face has no sharp shade beside it.
          if (quiet || step * k > out * 6 || step * k < gap) continue
          add(n, x0 - step * k, step)
          add(n, x1 + step * k, step)
          add(m, y0 - step * k, step)
          add(m, y1 + step * k, step)
        }
      })
    const known = new Map<number, number>()
    const open = (
      data: number[],
      at: number,
      low: number[],
      high: number[],
    ) => {
      const u = Math.max(low[n], Math.min(high[n], data[at + n]))
      const v = Math.max(low[m], Math.min(high[m], data[at + m]))
      const spot = Math.round(u * 8) * 1e6 + Math.round(v * 8)
      let value = known.get(spot)
      if (value === undefined)
        known.set(spot, (value = openness(u, v, prints, TIGHT * k)))
      return value
    }
    return { shown: brief ? 1 : 2, open }
  }
  const sides = [0, 1, 2].map((axis) => [side(axis, false), side(axis, true)])
  /** A softened edge takes after the flat parts, `low` to `high`, it joins. */
  const light = (data: number[], at: number, low: number[], high: number[]) => {
    let sum = 0
    let total = 0
    for (let axis = 0; axis < 3; axis++) {
      const lean = data[at + 3 + axis]
      if (Math.abs(lean) < 0.1) continue
      sum +=
        lean * lean * sides[axis][lean > 0 ? 1 : 0].open(data, at, low, high)
      total += lean * lean
    }
    return sum / total
  }
  return { cuts, sides, light }
}

/**
 * Darkens the boxes of a mesh wherever other things crowd them, with more
 * corners only where the light changes. There is one step for each box.
 */
function darken(mesh: Mesh, crowd: Crowd): Step[] {
  const { data, boxes } = mesh
  const done = { data: [] as number[], corners: [] as number[] }
  const keep = (from: number, to: number) => {
    let corner = done.data.length / STRIDE
    for (let i = from; i < to; i++) done.data.push(data[i])
    for (let i = from; i < to; i += STRIDE) done.corners.push(corner++)
  }
  // Boards laid side by side are one face, as far as light goes.
  let whole: ReturnType<typeof study> | undefined
  const steps = boxes.map((box, b) => () => {
    const { from, to, start } = box
    const [edge = Infinity] = crowd.view ?? []
    if (from[0] > edge || to[0] < -edge)
      return keep(start, boxes[b + 1]?.start ?? data.length)
    if (crowd.seam !== undefined)
      whole ??= study({ from: boxes[0].from, to: boxes.at(-1)!.to }, crowd)
    const { cuts, sides, light } = whole ?? study(box, crowd)
    const lines = cuts.map((all, axis) =>
      all.filter((at) => at > from[axis] && at < to[axis]),
    )
    const soft = data[start + STRIDE] - from[0]
    const [low, high] = [from.map((n) => n + soft), to.map((n) => n - soft)]
    const lit = (data: number[], at: number) => light(data, at, low, high)
    // The order `slab` lays them in: a piece of the front and of the back,
    // then the side, its softened front edge, and its back edge.
    const pick = (...corners: number[]) =>
      corners.map((i) =>
        data.slice(start + i * STRIDE, start + (i + 1) * STRIDE),
      )
    tile(done, pick(1, 25, 49, 73), lines[0], lines[1], lit)
    for (let edge = 0; edge < 4; edge++) {
      const i = edge * 24
      const { shown } = sides[(edge + 1) % 2][Number(edge === 1 || edge === 2)]
      const across = shown > 1 ? lines[edge % 2] : []
      const down = shown ? lines[2] : []
      tile(done, pick(i + 6, i + 7, i + 8, i + 11), across, down, lit)
      const rim = pick(i + 12, i + 13, i + 14, i + 17)
      tile(done, rim, lines[edge % 2], [], lit)
      keep(start + (i + 3) * STRIDE, start + (i + 6) * STRIDE)
      keep(start + (i + 18) * STRIDE, start + (i + 24) * STRIDE)
    }
  })
  return [...steps, () => void Object.assign(mesh, done)]
}

type Room = {
  k: number
  stout: number
  deck: number
  top: number
  books: { x: number; z: number }[]
  vase?: Point
}
type Shelves = {
  /** The planks at the back, and what the boards in front of them take light with. */
  wall: Mesh
  frame: Mesh
  boards: Block[]
  /** The bookends, and whatever else stands in it. */
  brass: Mesh
  things: Block[]
  /** How far from the middle the reader can see, or nothing if from anywhere. */
  view?: number[]
}

/**
 * Settles the bookcase and what stands in it into their own soft shadow. None of it
 * moves, so this is worked out once per size.
 */
export function nestle(
  { k, stout, deck, top, books, vase }: Room,
  { wall, frame, boards, brass, things, view }: Shelves,
) {
  const shelved = bindings.map(({ thick, tall }, i): Block => {
    const { x, z } = books[i]
    return {
      from: [x - (thick * stout) / 2, deck, z - tall * 0.72 * k],
      to: [x + (thick * stout) / 2, deck + tall * k, z - 4 * k],
      // Only the end ones have any wall in sight beside them.
      quiet: i > 0 && i < bindings.length - 1,
      near: true,
    }
  })
  const row: Block = { from: shelved[0].from, to: shelved.at(-1)!.to }
  const card: Block = {
    from: [-82 * k, top - 22 * k, 40 * k],
    to: [82 * k, top + 42 * k, 46 * k],
  }
  const rear: Block = { from: wall.boxes[0].from, to: wall.boxes.at(-1)!.to }
  // Three blocks laid across each other are close enough to round.
  const pot = [
    [17, 40],
    [29, 29],
    [40, 17],
  ].flatMap(([w, d]): Block[] => {
    if (!vase) return []
    const [x, y, z] = vase
    const from: Point = [x - w * k, y, z - d * k]
    return [{ from, to: [x + w * k, y + 70 * k, z + d * k] }]
  })
  const ends = brass.boxes
  const near = [...boards, rear, row, ...ends, card, ...things, ...pot]
  return {
    wall: [
      ...darken(wall, {
        ...{ blocks: [...boards, ...shelved, ...things], k, view, seam: 0.2 },
      }),
      () => shineBack(wall, rear, { k, deck }),
    ],
    frame: darken(frame, { blocks: near, k, view }),
    brass: darken(brass, { blocks: [...boards, row, ...ends], k, view }),
  }
}

/** The light that comes back at the wall off the books, so their tops stand out from it. */
function shineBack(
  wall: Mesh,
  { from, to }: Block,
  { k, deck }: Pick<Room, 'k' | 'deck'>,
) {
  const { data } = wall
  for (let i = 0; i < data.length; i += STRIDE) {
    const across = data[i] / (230 * k)
    const up = (data[i + 1] - deck - 400 * k) / (120 * k)
    data[i + 8] *= 1 + THROWN * Math.exp(-across * across - up * up)
  }
  // Dark wood behind the joints, or whatever is behind the case shows through.
  wall.grid(1, 1, (u, v) => [
    [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * v, from[2]],
    [0, 0, 1],
    u,
    v,
    0.05,
  ])
}

/** A pot is darker towards its foot, under its belly. */
export function shadePot({ data }: Mesh, [, foot]: Point, k: number) {
  for (let i = 0; i < data.length; i += STRIDE) {
    const up = data[i + 1] - foot
    const under = (1 - data[i + 4]) / 2
    data[i + 8] = 1 - 0.5 * under * (1 - up / Math.hypot(up, 40 * k))
  }
}
