import { place, type Mesh, type Point } from '../../../geometry'
import { coatAt } from './coat'
import { turned, type Outline } from './turned'

/** From his belt up: how high each row of braid is, and how far it goes to either side. */
const rows = [
  [152, 11.5],
  [160.5, 13],
  [169, 14.5],
  [177.5, 15.5],
]
const dome: Outline = [
  [1, 0],
  [0.92, 0.4],
  [0.55, 0.82],
  [0, 1],
]
const pad: Outline = [
  [13, 4.6],
  [13.5, 5.8],
  [12.8, 7.4],
  [9, 10.8],
  [4, 12.6],
  [0, 13],
]

/** On his coat, this far to the side and this high. */
const on = (x: number, y: number, out = 0): Point => {
  const r = coatAt(y) + out
  return [r * Math.sin(x / r), y, r * Math.cos(x / r)]
}

/** A small dome that faces the reader, or a little to one side. */
export const stud = (mesh: Mesh, at: Point, size: number, turn = 0) =>
  turned(mesh, dome, {
    ...{ steps: 10, round: Math.PI },
    to: place(at, size, turn, 90),
  })

/** A cord that lies on something round, through these spots. */
export function cord(mesh: Mesh, line: Point[], thick: number) {
  mesh.grid(3, line.length - 1, (u, v) => {
    const [x, y, z] = line[Math.round(v * (line.length - 1))]
    const flat = Math.hypot(x, z)
    const a = (u - 0.5) * Math.PI
    const [out, up] = [Math.cos(a) / flat, -Math.sin(a)]
    const n: Point = [x * out, up, z * out]
    return [[x + n[0] * thick, y + up * thick, z + n[2] * thick], n, 0, 0]
  })
}

/** Two cords from button to button, row by row, and the buckle of his belt. */
export function braid(mesh: Mesh) {
  for (const [y, half] of rows) {
    for (const lift of [-1.25, 1.25]) {
      const line = Array.from({ length: 11 }, (_, i) => {
        const s = i / 5 - 1
        return on(s * half, y + lift + 1.6 * s * s)
      })
      cord(mesh, line, 0.95)
    }
    for (const side of [-1, 1]) {
      const [x, up] = [side * half, y + 1.6]
      stud(mesh, on(x, up, 0.2), 2.6, (x / coatAt(up)) * 57.3)
    }
  }
  // Its frame, once round.
  const [wide, high] = [6.4, 5]
  mesh.grid(24, 3, (u, v) => {
    const [a, b] = [u * Math.PI * 2, v * Math.PI]
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const square = Math.max(Math.abs(c), Math.abs(s)) ** 0.8
    const out = 1 + (0.24 * Math.cos(b)) / square
    const x = ((wide * c) / square) * out
    const y = 142 + ((high * s) / square) * out
    const r = 30.2 + 1.3 * Math.sin(b)
    const facing: Point = [c * Math.cos(b), s * Math.cos(b), Math.sin(b)]
    return [[r * Math.sin(x / r), y, r * Math.cos(x / r)], facing, 0, 0]
  })
}

/** A pad on a shoulder, with cords that hang from its edge. */
export function shoulder(mesh: Mesh) {
  turned(mesh, pad, { steps: 18 })
  const cords = 15
  mesh.grid(cords * 4, 1, (u, v) => {
    const turn = (u * 2 - 1) * 2.2
    const a = u * cords * Math.PI * 2
    const r = 12.9 + 0.6 * Math.cos(a) + 0.5 * (1 - v)
    const facing = turn + 0.9 * Math.sin(a)
    const y = v ? 5.2 : -3 - 0.9 * Math.cos(a)
    const n: Point = [Math.sin(facing), 0, Math.cos(facing)]
    const open = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(a))
    return [[Math.sin(turn) * r, y, Math.cos(turn) * r], n, 0, 0, open]
  })
}
