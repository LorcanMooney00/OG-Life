import { bindings } from '../../lib/bindings'
import type { Volume } from '../book'
import { STRIDE, type Matrix, type Mesh, type Point } from '../geometry'

// How much light things take from each other when they are close. 0 is none.
/** Corners of the bookcase, and the shelf around what stands on it. */
const CORNERS = 0.75
/** The thin dark line right where two things touch. */
const TOUCH = 0.7
/** Between the books, and at their feet. */
const ROW = 0.78
/** On the desk around the book. */
const DESK = 0.9
/** On a page with another sheet leaning over it. */
const FOLD = 0.6
/** In the groove where a cover bends. */
const GROOVE = 0.3
/** How much light the books throw back at the wall, right above them. */
const THROWN = 4
/** What is left of the soft light on the shelf, far away from the lamp. */
const CORNER = 0.05
/** Wood that light hardly reaches still shows, rather than going black. */
const DARKEST = 0.3

type Room = {
  k: number
  deck: number
  top: number
  books: { x: number; z: number }[]
}
/** Something solid that light has to come round. `quiet` ones need no detail. */
type Block = { from: Point; to: Point; quiet?: boolean }
/** Its outline on the face beside it, and how it stands out from there. */
type Print = {
  x0: number
  y0: number
  x1: number
  y1: number
  out: number
  gap: number
  quiet?: boolean
}
type Corner = number[]

// Sizes are for a 390-wide shelf.
/** Things further off than this take no light. */
const REACH = 130
const TIGHT = 14
/** Where to work out the light around an edge. It changes fastest close in. */
const STEPS = [0, 12, 34, 80, 160]

/** Directions to look in, as how far each goes to move one across or up. */
const around = Array.from({ length: 12 }, (_, i) => {
  const angle = ((i + 0.5) / 12) * 2 * Math.PI
  return { c: 1 / Math.cos(angle), s: 1 / Math.sin(angle) }
})

/** Looks around from a spot on a flat face, over whatever stands on it. */
function openness(u: number, v: number, prints: Print[], tight: number) {
  let wide = 0
  let close = 0
  for (const { c, s } of around) {
    let far = 1
    let near = 1
    for (const { x0, y0, x1, y1, out, gap } of prints) {
      const enter = Math.max(
        ((c > 0 ? x0 : x1) - u) * c,
        ((s > 0 ? y0 : y1) - v) * s,
      )
      const leave = Math.min(
        ((c > 0 ? x1 : x0) - u) * c,
        ((s > 0 ? y1 : y0) - v) * s,
      )
      if (leave <= 0 || leave <= enter) continue
      if (enter > 0) {
        const away = enter * enter
        const small = Math.min(out, tight)
        far = Math.min(far, away / (away + out * out))
        near = Math.min(near, away / (away + small * small))
      } else {
        // Right behind it, where light only comes in at the side.
        const slot = (gap * gap) / (gap * gap + leave * leave)
        far = Math.min(far, slot)
        near = Math.min(near, slot)
      }
    }
    wide += far
    close += near
  }
  wide /= around.length
  close /= around.length
  const open = (1 - CORNERS * (1 - wide)) * (1 - TOUCH * (1 - close))
  return Math.max(DARKEST, open)
}

/** Lays a flat face again as a grid, with corners on each of these lines. */
function tile(
  into: number[],
  [a, b, c, d]: Corner[],
  across: number[],
  down: number[],
  light: (corner: Corner) => number,
) {
  const along = (p: Corner, q: Corner, lines: number[]) => {
    const axis = [0, 1, 2].find((n) => q[n] !== p[n]) ?? 0
    const parts = lines.map((at) => (at - p[axis]) / (q[axis] - p[axis]))
    // A softened edge is shorter on its inner side, so ends can overrun.
    return [0, ...parts.map((t) => Math.max(0, Math.min(1, t))), 1].sort(
      (s, t) => s - t,
    )
  }
  const between = (p: Corner, q: Corner, t: number) =>
    p.map((n, i) => n + (q[i] - n) * t)
  const rows = along(a, d, down).map((t) => {
    const [left, right] = [between(a, d, t), between(b, c, t)]
    return along(left, right, across).map((t) => {
      const corner = between(left, right, t)
      corner[8] = light(corner)
      return corner
    })
  })
  const put = (...corners: Corner[]) => {
    for (const corner of corners)
      for (let n = 0; n < STRIDE; n++) into.push(corner[n])
  }
  for (let i = 1; i < rows.length; i++)
    for (let j = 1; j < rows[i].length; j++) {
      const [p, q] = [rows[i - 1][j - 1], rows[i - 1][j]]
      const [r, s] = [rows[i][j], rows[i][j - 1]]
      if (Math.abs(p[8] - q[8] + r[8] - s[8]) < 0.03) put(p, q, r, p, r, s)
      else {
        // Where two edges meet, one diagonal would show, so go round a middle.
        const m = between(p, r, 0.5)
        m[8] = light(m)
        put(m, p, q, m, q, r, m, r, s, m, s, p)
      }
    }
}

/**
 * Darkens the boxes of a mesh wherever other things crowd them, with more
 * corners only where the light changes. `seam` is for boards laid side by
 * side: it is how much light gets down between them.
 */
function darken(
  mesh: Mesh,
  blocks: Block[],
  k: number,
  view: number[],
  seam?: number,
) {
  const { data, boxes } = mesh
  const done: number[] = []
  const keep = (from: number, to: number) => {
    for (let i = from; i < to; i++) done.push(data[i])
  }

  const study = ({ from, to }: Block) => {
    const cuts: number[][] = [[], [], []]
    const add = (axis: number, at: number, step: number) => {
      const edge = view[axis] ?? Infinity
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
      // The reader looks from the middle, so the far sides never show, but an
      // underside does while the shelf rises out of sight.
      const shown = axis === 2 ? up : face * way < 0
      const brief = axis === 1 && (shown ? face < -view[1] : !up)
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
          quiet: block.quiet,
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
        for (const step of STEPS)
          for (const { x0, y0, x1, y1, out, gap, quiet } of prints) {
            // What does not touch the face has no sharp shade beside it.
            if (quiet || step * k > out * 6 || step * k < gap) continue
            add(n, x0 - step * k, step)
            add(n, x1 + step * k, step)
            add(m, y0 - step * k, step)
            add(m, y1 + step * k, step)
          }
      const known = new Map<number, number>()
      const open = (corner: Corner, low: Corner, high: Corner) => {
        const u = Math.max(low[n], Math.min(high[n], corner[n]))
        const v = Math.max(low[m], Math.min(high[m], corner[m]))
        const at = Math.round(u * 8) * 1e6 + Math.round(v * 8)
        let value = known.get(at)
        if (value === undefined)
          known.set(at, (value = openness(u, v, prints, TIGHT * k)))
        return value
      }
      return { shown: brief ? 1 : 2, open }
    }
    const sides = [0, 1, 2].map((axis) => [side(axis, false), side(axis, true)])
    /** A softened edge takes after the flat parts, `low` to `high`, it joins. */
    const light = (corner: Corner, low: Corner, high: Corner) => {
      let sum = 0
      let total = 0
      for (let axis = 0; axis < 3; axis++) {
        const lean = corner[3 + axis]
        if (Math.abs(lean) < 0.1) continue
        const { open } = sides[axis][Number(lean > 0)]
        sum += lean * lean * open(corner, low, high)
        total += lean * lean
      }
      return sum / total
    }
    return { cuts, sides, light }
  }

  // Boards laid side by side are one face, as far as light goes.
  const whole =
    seam === undefined
      ? undefined
      : study({ from: boxes[0].from, to: boxes.at(-1)!.to })
  boxes.forEach((box, b) => {
    const { from, to, start } = box
    if (from[0] > view[0] || to[0] < -view[0])
      return keep(start, boxes[b + 1]?.start ?? data.length)
    const { cuts, sides, light } = whole ?? study(box)
    const lines = cuts.map((all, axis) =>
      all.filter((at) => at > from[axis] && at < to[axis]),
    )
    const soft = data[start + STRIDE] - from[0]
    const [low, high] = [from.map((n) => n + soft), to.map((n) => n - soft)]
    const lit = (corner: Corner) => light(corner, low, high)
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
  mesh.data = done
  mesh.corners = Array.from({ length: done.length / STRIDE }, (_, i) => i)
}

/**
 * Settles the bookcase and what stands in it into their own soft shadow. None
 * of it moves, so this is worked out once per size. `view` is how far from the
 * middle the reader can see.
 */
export function nestle(
  { frame, wall, brass, pot }: Record<'frame' | 'wall' | 'brass' | 'pot', Mesh>,
  { k, deck, top, books }: Room,
  view: number[],
) {
  const shelved = bindings.map(({ thick, tall }, i): Block => {
    const { x, z } = books[i]
    return {
      from: [x - (thick * k) / 2, deck, z - tall * 0.72 * k],
      to: [x + (thick * k) / 2, deck + tall * k, z - 4 * k],
      // Only the end ones have any wall in sight beside them.
      quiet: i > 0 && i < bindings.length - 1,
    }
  })
  const row: Block = { from: shelved[0].from, to: shelved.at(-1)!.to }
  const card: Block = {
    from: [-82 * k, top - 22 * k, 40 * k],
    to: [82 * k, top + 42 * k, 46 * k],
  }
  const boards: Block[] = [...frame.boxes]
  const rear: Block = { from: wall.boxes[0].from, to: wall.boxes.at(-1)!.to }
  const near = [...boards, rear, row, ...brass.boxes, card]
  if (pot.data.length) {
    // The first point is the middle of its foot. Three blocks laid across each
    // other are close enough to round.
    const [x, y, z] = pot.data
    for (const [w, d] of [
      [17, 40],
      [29, 29],
      [40, 17],
    ])
      near.push({
        from: [x - w * k, y, z - d * k],
        to: [x + w * k, y + 70 * k, z + d * k],
      })
    for (let i = 0; i < pot.data.length; i += STRIDE) {
      const up = pot.data[i + 1] - y
      const under = (1 - pot.data[i + 4]) / 2
      pot.data[i + 8] = 1 - 0.5 * under * (1 - up / Math.hypot(up, 40 * k))
    }
  }
  darken(wall, [...boards, ...shelved], k, view, 0.2)
  // Light comes back at the wall off the books, so their tops stand out from it.
  for (let i = 0; i < wall.data.length; i += STRIDE) {
    const across = wall.data[i] / (230 * k)
    const up = (wall.data[i + 1] - deck - 400 * k) / (120 * k)
    wall.data[i + 8] *= 1 + THROWN * Math.exp(-across * across - up * up)
  }
  // Dark wood behind the joints, or whatever is behind the case shows through.
  wall.grid(1, 1, (u, v) => [
    [
      rear.from[0] + (rear.to[0] - rear.from[0]) * u,
      rear.from[1] + (rear.to[1] - rear.from[1]) * v,
      rear.from[2],
    ],
    [0, 0, 1],
    u,
    v,
    0.05,
  ])
  darken(frame, near, k, view)
  darken(brass, [...boards, row, ...brass.boxes], k, view)
}

/**
 * What crowds a book in the row, for `occlude`: the ones on its left and right
 * (nearest side, front, top), then the shelf (height, front, scale, 1). The
 * one going `out` leaves more and more room.
 */
export function beside(
  { k, deck, books }: Room,
  raised: number[],
  i: number,
  [x, y, z]: Point,
  out = -1,
  pull = 0,
) {
  const next = (side: number) => {
    const j = i + side
    if (!bindings[j]) {
      // The row ends at a bookend.
      const edge = side * (bindings[i].thick / 2 + 5.5) * k
      return [books[i].x + x + edge, z - 8 * k, deck + y + 178 * k, 0]
    }
    const { thick, tall } = bindings[j]
    const gone = j === out ? 400 * pull ** 3 : 0
    return [
      books[j].x + x - side * (thick / 2 - gone) * k,
      // Spines are round, so they stand proud a little further back.
      books[j].z + z + (58 * raised[j] - 0.085 * thick) * k,
      deck + y + (tall + 15 * raised[j]) * k,
      0,
    ]
  }
  return [...next(-1), ...next(1), deck + y, 40 * k + z, k, 1]
}

/**
 * What crowds the desk, for `occlude`: half the size of the book on it, its
 * thickness, and how close it is when `above` where it comes to rest. Then how
 * to find a spot's place across and up the desk, from the middle of the book.
 */
export function resting(
  { width, height, thick, board, lip, near }: Volume,
  above: number,
  desk: Matrix,
) {
  const along = (axis: number) => {
    const [x, y, z] = desk.slice(axis * 4, axis * 4 + 3)
    return [x, y, z, -(x * desk[12] + y * desk[13] + z * desk[14])]
  }
  return [
    width / 2 + lip,
    height / 2 + lip,
    thick + 2 * board,
    near * Math.exp(-above / 30),
    ...along(0),
    ...along(1),
  ]
}

/**
 * How open a page is, `u` of the way out from the spine, when another sheet
 * bound beside it leans over it at an angle.
 */
export function fold(u: number, angle: number) {
  const past = u - Math.cos(angle)
  const rise = Math.sin(angle)
  const lost = 0.5 - past / (2 * Math.sqrt(past * past + rise * rise + 1e-6))
  // Squared, so only tight places darken and an open page stays bright.
  return 1 - FOLD * lost * lost
}

const glsl = (n: number) => n.toFixed(3)

/**
 * How the row shades a book. A spine has corners enough to carry this, so the
 * vertex shader does it there; the plain boards beside it go pixel by pixel.
 */
export const row = `
// What stands close to this item, from \`beside\` for a book in the row or from
// \`resting\` for the desk. All zero when nothing does.
uniform vec4 crowd[3];

float row(vec3 spot, vec3 face, float away){
  vec4 left = crowd[0], right = crowd[1], shelf = crowd[2];
  float k = shelf.z, snug = ${glsl(ROW)} * shelf.w * (1. - away);
  if (snug <= 0.) return 1.;
  // The books on either side and the shelf below, all at once: how far off
  // each one is, how far it rises past this spot, and the lean towards it.
  vec3 far = max(vec3(spot.x - left.x, right.x - spot.x, spot.y - shelf.x), .5 * k);
  vec3 tall = min(vec3(left.y, right.y, shelf.y) - spot.z, 26. * k);
  vec3 to = vec3(-face.x, face.x, -face.y);
  vec3 lost = .5 + .5 * (to * tall - face.z * far) * inversesqrt(far * far + tall * tall);
  lost *= step(0., to * far + face.z * tall) * 900. * k * k / (900. * k * k + far * far);
  // A shorter book hides nothing above its top.
  lost.xy *= clamp((vec2(left.z, right.z) - spot.y) / (far.xy + 6. * k) * .5 + .5, 0., 1.);
  vec3 kept = 1. - snug * lost;
  return kept.x * kept.y * kept.z;
}
`

export const occlusion = `
${row}

// How much of the room's soft light reaches this spot, from 0 to 1.
float occlude(Surface s){
  float o = open;
  if (kind == WOOD) {
    vec4 book = crowd[0];
    // The bookcase has no light but the lamp's, so what the room throws back is
    // gone from the corners too.
    if (book.w <= 0.) return o * mix(${glsl(CORNER)}, 1., min(pooling(at), 1.));
    vec2 spot = vec2(dot(at, crowd[1].xyz) + crowd[1].w, dot(at, crowd[2].xyz) + crowd[2].w);
    float far = length(max(abs(spot) - book.xy, 0.));
    // A wide soft shade, and a thin one right at the edge.
    vec2 shade = .5 - .5 * far * inversesqrt(far * far + book.z * book.z * vec2(1., .02) + 1e-9);
    return o * (1. - ${glsl(DESK)} * book.w * (shade.x * .8 + shade.y * .5));
  }
  if (kind == PLAIN) o *= row(at, s.flat_, shelter);
  if (kind == LEATHER) o *= 1. - ${glsl(GROOVE)} * (1. - smoothstep(.17, .34, s.print.r));
  return o;
}
`
