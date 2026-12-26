import { Mesh, rectangle, STRIDE, type Point } from './geometry'
import { fold } from './light/occlusion'

/** Sizes are in page units. The page's face is at z = 0, facing +z. */
export type Volume = {
  width: number
  height: number
  /** Pages only, without the boards. */
  thick: number
  /** 0 is shut, 1 is lying open. */
  open: number
  board: number
  /** How far the boards reach past the pages. */
  lip: number
  /** How much its parts darken each other. The real page has none of it. */
  near: number
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Light falling into the fold beside the spine, `u` of the way out from it. */
const gutter = (u: number) => 1 - 0.55 * Math.exp(-u / 0.07)

/** The cut edges of the pages, between the boards of a book. */
export const EDGE = '#e3d3b0'

export function spineDepth({ thick, board }: Volume) {
  return (thick + 2 * board) * 0.24
}

function boardMesh(volume: Volume, z0: number, z1: number, angle: number) {
  const { width, height, lip } = volume
  const x0 = -width / 2 - 2
  const x1 = width / 2 + lip
  const y = height / 2 + lip
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  return new Mesh().slab(
    (i) => rectangle(x0, -y, x1, y, i, 9),
    z0,
    z1,
    1.6,
    (px, py) => [(px - x0) / (x1 - x0), 0.5 - py / (2 * y)],
    ([px, py, pz], normal) => {
      const dx = normal ? px : px - x0
      return [
        dx * c - pz * s + (normal ? 0 : x0),
        py,
        dx * s + pz * c,
      ] satisfies Point
    },
  )
}

export function coverMesh(volume: Volume) {
  return boardMesh(volume, 0.6, volume.board, Math.PI * volume.open)
}

/** Where something on the front of the cover is, across and down: each pair is a part
 * of the cover, and the part of the picture that belongs there. */
export type Inset = { columns: [number, number][]; rows: [number, number][] }

export function insetMesh(
  { width, height, lip, board, open }: Volume,
  { columns, rows }: Inset,
  /** How far it lies above the cover, and above whatever else is on that. */
  over: number,
) {
  const [wide, tall] = [width + 2 + lip, height + 2 * lip]
  const angle = Math.PI * open
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  const z = board + over
  const [across, up] = [columns.length - 1, rows.length - 1]
  return new Mesh().grid(across, up, (i, j) => {
    const [x, u] = columns[Math.round(i * across)]
    const [y, v] = rows[Math.round((1 - j) * up)]
    return [
      [
        -width / 2 - 2 + wide * x * c - z * s,
        tall * (0.5 - y),
        wide * x * s + z * c,
      ],
      [-s, 0, c],
      u,
      v,
    ]
  })
}

/** The paper pasted inside the cover, facing a first leaf turned this far. */
export function liningMesh({ width, height, open, near }: Volume, leaf = 0) {
  const angle = Math.PI * open
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  return new Mesh().grid(12, 1, (u, v) => {
    const x = (width - 3) * u
    const shut = gutter(u) * fold(u, Math.PI * Math.max(0, open - leaf))
    return [
      [-width / 2 - 2 + x * c, (v - 0.5) * (height - 2), x * s],
      [s, 0, -c],
      u,
      v,
      mix(0.6 + 0.4 * u, shut, near),
    ]
  })
}

export function backMesh(volume: Volume) {
  const mesh = boardMesh(volume, -volume.thick - volume.board, -volume.thick, 0)
  // The pages stand on this board, so its rim is in their corner.
  for (let i = 0; i < mesh.data.length; i += STRIDE)
    if (mesh.data[i + 5] > 0.9) mesh.data[i + 8] = 1 - 0.4 * volume.near
  return mesh
}

export function pagesMesh({ width, height, thick, open, near }: Volume) {
  const mesh = new Mesh().slab(
    (i) => rectangle(-width / 2, -height / 2, width / 2, height / 2, i),
    -thick,
    -0.4,
    0.5,
    (x, y) => [x, y],
    undefined,
    true,
  )
  // Their sides are set back between the boards, until the cover lifts away.
  for (let i = 0; i < mesh.data.length; i += STRIDE) {
    const down = -mesh.data[i + 2] / thick
    const lid = 1 - Math.min(1, open * 3)
    if (Math.abs(mesh.data[i + 5]) < 0.9)
      mesh.data[i + 8] = 1 - 0.5 * near * mix(lid, 1, down)
  }
  return mesh
}

const bands = [0.075, 0.2, 0.36, 0.8, 0.925]

export function spineMesh(volume: Volume) {
  const { width, height, thick, open, board, lip } = volume
  const tall = height + 2 * lip
  const front = board * Math.max(-1, 1 - open * 4) - (open ? 1 : 0)
  const rear = -thick - board
  const depth = spineDepth(volume) * (1 - 0.45 * Math.min(1, open * 2))
  const x0 = -width / 2 - 1
  // It is made again for every picture of a book that opens, so what is the same all the
  // way across or down is only worked out once.
  const rows = Array.from({ length: 111 }, (_, i) => {
    const v = i / 110
    const band = bands.reduce(
      (sum, at) => sum + Math.exp(-Math.pow(((v - at) * tall) / 5.5, 4)),
      0,
    )
    const isOver = bands.some((at) => v > at && Math.abs(v - at) * tall < 9)
    // Darker at the foot of each band, and down in the joints at the sides.
    const off = Math.min(...bands.map((at) => Math.abs(v - at)))
    return {
      band,
      slope: (1 - 2 * Number(isOver)) * band * (1 - band) * 2.6,
      open: 1 - 0.3 * Math.exp(-Math.pow((off * tall - 8) / 5, 2)),
    }
  })
  const columns = Array.from({ length: 17 }, (_, i) => {
    // From front to back, so that its outside faces out like everything else.
    const a = Math.PI * (1 - i / 16)
    const half = (front - rear) / 2
    return {
      // A squared-off curve, like cloth drawn tight over a flat back.
      bulge: Math.pow(Math.sin(a), 0.62),
      z: (front + rear) / 2 - half * Math.cos(a),
      nx: -Math.max(0.03, Math.sin(a)),
      nz: -Math.cos(a) * (depth / half) * 1.6,
      u: (1 - Math.cos(a)) / 2,
      open: 1 - 0.4 * Math.pow(1 - Math.sin((Math.PI * i) / 16), 4),
    }
  })
  const mesh = new Mesh()
  return mesh.weave(16, 110, (across, v) => {
    const row = rows[Math.round(v * 110)]
    const { bulge, z, nx, nz, u, open } = columns[Math.round(across * 16)]
    const { band, slope } = row
    const length = Math.hypot(nx, nz, slope)
    mesh.put(
      x0 - depth * bulge - 2.4 * band * Math.min(1, 3 * bulge),
      (0.5 - v) * tall,
      z,
      nx / length,
      slope / length,
      nz / length,
      u,
      v,
      row.open * open,
    )
  })
}

/**
 * How a leaf curls part way through a turn, `v` of the way up it: the angle it
 * leaves the gutter at, and how much further it has bent by its free edge. That
 * edge leads as it lifts and trails as it lands, and the bottom corner goes a
 * little ahead of the top.
 */
export function curl(turn: number, v: number) {
  const lift = Math.sin(Math.PI * turn)
  const t = Math.max(0, Math.min(1, turn + 0.05 * lift * (0.5 - v)))
  const root = Math.PI * t
  const bend = 1.15 * Math.sin(2 * Math.PI * t) + 0.22 * Math.sin(root)
  return { t, root, bend }
}

/**
 * A page part way through a turn. `over` and `under` are how far the sheets on
 * each side of it have turned.
 */
export function leafMesh(
  { width, height, near }: Volume,
  turn: number,
  rest: number,
  landed: number,
  over: number,
  under: number,
) {
  const curls = Array.from({ length: 6 }, (_, i) => curl(turn, i / 5))
  const mesh = new Mesh()
  return mesh.weave(26, 5, (u, v) => {
    const { t, root, bend } = curls[Math.round(v * 5)]
    const tip = root + bend * u
    const straight = Math.abs(bend) < 0.001
    const x = straight
      ? u * Math.cos(root)
      : (Math.sin(tip) - Math.sin(root)) / bend
    const z = straight
      ? u * Math.sin(root)
      : (Math.cos(root) - Math.cos(tip)) / bend
    // The side the reader sees is crowded by the sheet it faces.
    const front = Math.max(0, Math.min(1, 0.5 + 2.5 * Math.cos(tip)))
    const shut = mix(
      fold(u, Math.PI * Math.max(0, t - under)),
      fold(u, Math.PI * Math.max(0, over - t)),
      front,
    )
    mesh.put(
      -width / 2 + x * width,
      (v - 0.5) * height,
      Math.max(0, z * width) + rest + (landed - rest) * t,
      -Math.sin(tip),
      0,
      Math.cos(tip),
      u,
      1 - v,
      mix(Math.min(1, 0.5 + u * 9), gutter(u) * shut, near),
    )
  })
}
