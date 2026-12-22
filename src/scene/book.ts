import { Mesh, rectangle, type Point } from './geometry'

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
}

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

/** The paper pasted inside the cover. */
export function liningMesh({ width, height, open }: Volume) {
  const angle = Math.PI * open
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  return new Mesh().grid(1, 1, (u, v) => {
    const x = (width - 3) * u
    return [
      [-width / 2 - 2 + x * c, (v - 0.5) * (height - 2), x * s],
      [s, 0, -c],
      u,
      v,
      u ? 1 : 0.6,
    ]
  })
}

export function backMesh(volume: Volume) {
  return boardMesh(volume, -volume.thick - volume.board, -volume.thick, 0)
}

export function pagesMesh({ width, height, thick }: Volume) {
  return new Mesh().slab(
    (i) => rectangle(-width / 2, -height / 2, width / 2, height / 2, i),
    -thick,
    -0.4,
    0.5,
    (x, y) => [x, y],
    undefined,
    true,
  )
}

const bands = [0.075, 0.2, 0.36, 0.8, 0.925]

export function spineMesh(volume: Volume) {
  const { width, height, thick, open, board, lip } = volume
  const tall = height + 2 * lip
  const front = board * Math.max(-1, 1 - open * 4) - (open ? 1 : 0)
  const rear = -thick - board
  const depth = spineDepth(volume) * (1 - 0.45 * Math.min(1, open * 2))
  const x0 = -width / 2 - 1
  return new Mesh().grid(16, 110, (u, v) => {
    const a = Math.PI * u
    const band = bands.reduce(
      (sum, at) => sum + Math.exp(-Math.pow(((v - at) * tall) / 5.5, 4)),
      0,
    )
    // A squared-off curve, like cloth drawn tight over a flat back.
    const bulge = Math.pow(Math.sin(a), 0.62)
    const half = (front - rear) / 2
    const z = (front + rear) / 2 - half * Math.cos(a)
    const nx = -Math.max(0.03, Math.sin(a))
    const nz = -Math.cos(a) * (depth / half) * 1.6
    const slope =
      (1 -
        2 * Number(bands.some((at) => v > at && Math.abs(v - at) * tall < 9))) *
      band *
      (1 - band) *
      2.6
    const length = Math.hypot(nx, nz, slope)
    return [
      [
        x0 - depth * bulge - 2.4 * band * Math.min(1, 3 * bulge),
        (0.5 - v) * tall,
        z,
      ],
      [nx / length, slope / length, nz / length],
      (1 - Math.cos(a)) / 2,
      v,
    ]
  })
}

/**
 * A page part way through a turn. The free edge leads as it lifts and trails
 * as it lands, and the bottom corner goes a little ahead of the top.
 */
export function leafMesh(
  { width, height }: Volume,
  turn: number,
  rest: number,
  landed: number,
) {
  return new Mesh().grid(26, 5, (u, v) => {
    const lift = Math.sin(Math.PI * turn)
    const t = Math.max(0, Math.min(1, turn + 0.05 * lift * (0.5 - v)))
    const root = Math.PI * t
    const bend = 1.15 * Math.sin(2 * Math.PI * t) + 0.22 * Math.sin(root)
    const tip = root + bend * u
    const straight = Math.abs(bend) < 0.001
    const x = straight
      ? u * Math.cos(root)
      : (Math.sin(tip) - Math.sin(root)) / bend
    const z = straight
      ? u * Math.sin(root)
      : (Math.cos(root) - Math.cos(tip)) / bend
    return [
      [
        -width / 2 + x * width,
        (v - 0.5) * height,
        Math.max(0, z * width) + rest + (landed - rest) * t,
      ],
      [-Math.sin(tip), 0, Math.cos(tip)],
      u,
      1 - v,
      Math.min(1, 0.5 + u * 9),
    ]
  })
}
