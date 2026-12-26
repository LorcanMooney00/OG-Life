import { describe, expect, it } from 'vitest'
import { STRIDE, type Mesh } from '../../geometry'
import { SOME_ROOM, type Plan } from '../../room/plan'
import { LEDGE } from '../ledge'
import { shapes, type Name } from '../lying'
import { laidOn, makeThings } from './laid'

const made = makeThings()

/** Everything that the corners of a mesh say. */
const cornersOf = ({ data }: Mesh) =>
  Array.from({ length: data.length / STRIDE }, (_, i) => {
    const [x, y, z, a, b, c, , , open] = data.slice(
      i * STRIDE,
      (i + 1) * STRIDE,
    )
    return { x, y, z, n: [a, b, c], open }
  })
/** From where to where it goes in one direction. */
const reach = (mesh: Mesh, way: 'x' | 'y' | 'z') => {
  const all = cornersOf(mesh).map((corner) => corner[way])
  return [Math.min(...all), Math.max(...all)]
}

describe.each(Object.keys(made) as Name[])('the %s by itself', (name) => {
  const mesh = made[name]

  it('lies on what is under it, neither above that nor in it', () => {
    expect(Math.abs(reach(mesh, 'y')[0])).toBeLessThan(0.15)
  })

  it('is as long and as thick as the shade it throws', () => {
    const { half, thick, flat } = shapes[name]
    const [from, to] = reach(mesh, 'x')
    expect(Math.abs(from + to)).toBeLessThan(1)
    expect(Math.abs((to - from) / 2 - half)).toBeLessThan(0.6)
    // A clip may stick out.
    const [, back] = reach(mesh, 'z')
    expect(back).toBeGreaterThan(thick + flat - 2)
    expect(back).toBeLessThan(thick + flat + 3)
  })

  it('faces some way everywhere, and has light between none and all', () => {
    for (const { n, open } of cornersOf(mesh)) {
      expect(Math.hypot(...n)).toBeCloseTo(1, 4)
      expect(open).toBeGreaterThanOrEqual(0)
      expect(open).toBeLessThanOrEqual(1)
    }
  })
})

describe('all of it on the ledge', () => {
  const plan: Plan = {
    ...SOME_ROOM,
    pens: { blue: 1500, green: 2500, black: 3000 },
  }
  const { left, right, foot, front } = plan.board
  const { pens, eraser } = laidOn(plan, made)

  it.each([
    ['pens', pens],
    ['eraser', eraser],
  ])('has the %s between the frame and the lip', (_, mesh) => {
    const [back, out] = reach(mesh, 'z')
    expect(back).toBeGreaterThan(front + LEDGE.from)
    expect(out).toBeLessThan(front + LEDGE.lip)
    expect(reach(mesh, 'y')[0]).toBeCloseTo(foot + LEDGE.top, 0)
    const [from, to] = reach(mesh, 'x')
    expect(from).toBeGreaterThan(left)
    expect(to).toBeLessThan(right)
  })

  it('is no more than a phone can draw beside everything else', () => {
    const triangles = (pens.corners.length + eraser.corners.length) / 3
    expect(triangles).toBeLessThan(20000)
    const last = pens.data.length / STRIDE - 1
    expect(pens.corners.reduce((n, corner) => Math.max(n, corner))).toBe(last)
  })

  it('leaves what was made as it was, for the next time', () => {
    const [from] = reach(made.green, 'x')
    laidOn({ ...plan, pens: { green: 1700 } }, made)
    expect(reach(made.green, 'x')[0]).toBe(from)
  })
})
