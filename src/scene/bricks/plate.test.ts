import { describe, expect, test } from 'vitest'
import { Mesh, STRIDE } from '../geometry'
import { BORDER, frame, LEAN, UPRIGHT, WIDE, type Size } from './frame'
import { BARE } from './palette'
import { lay, STUD } from './pieces'

/** The spots of an empty picture. The first brick of it is its plate with the studs. */
function spotsOf(size: Size) {
  const [plate, ...rest] = frame(size).map((brick) => {
    const mesh = new Mesh()
    lay(mesh, brick)
    return Array.from({ length: mesh.size }, (_, i) => {
      const [x, y, z, , , , u, v] = mesh.data.subarray(i * STRIDE)
      return { x, y, z, u, v }
    })
  })
  return { plate, rest: rest.flat() }
}
type Seen = ReturnType<typeof spotsOf>['plate'][number]

/** Which spot of the plate the light takes this for: across, down, and if on a stud. */
const read = ({ u, v }: Seen) => ({
  across: u * BARE.studs,
  down: Math.abs(v - BARE.middle) * BARE.studs,
  isStud: v > BARE.middle,
})
const most = (all: number[]) =>
  all.reduce((a, b) => Math.max(a, Math.abs(b)), 0)

describe.each([
  ['upright', UPRIGHT],
  ['wide', WIDE],
])('the bare plate of an empty picture that is %s', (_, size) => {
  const { plate, rest } = spotsOf(size)

  test('tells the light where each spot is', () => {
    const [across, up] = size
    const off = plate.map((spot) => {
      const { x, y, z } = spot
      const high = (y - BORDER) * Math.cos(LEAN) - z * Math.sin(LEAN)
      const { across: right, down } = read(spot)
      return Math.hypot(right - (x + across / 2), down - (up - high))
    })
    expect(most(off)).toBeLessThan(0.001)
  })

  test('has the middle of each stud half way between whole numbers', () => {
    const studs = plate.map(read).filter(({ isStud }) => isStud)
    expect(studs).toHaveLength(size[0] * size[1] * STUD.sides * 3)
    const off = studs.map(
      ({ across, down }) =>
        Math.hypot((across % 1) - 0.5, (down % 1) - 0.5) - STUD.radius,
    )
    expect(most(off)).toBeLessThan(0.001)
  })

  test('has its colour from where there is no other in the palette', () => {
    // That has three rows, with the others in the middle one, and then begins again. So
    // near a whole number it is only this one, for as far as half a row.
    const off = plate.map(({ v }) => v - Math.round(v))
    expect(most(off)).toBeLessThan(1 / 6)
    expect(new Set(rest.map(({ v }) => v))).toEqual(new Set([0.5]))
  })
})
