import { describe, expect, it } from 'vitest'
import { Mesh, STRIDE } from './geometry'

const square = () => new Mesh().sheet(0, 0, 10, 10, 5)

describe('a mesh', () => {
  it('counts the corners of what is added from what is there', () => {
    const mesh = square().sheet(20, 0, 30, 10, 5)
    expect([...mesh.corners]).toEqual([0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6])
    expect(mesh.data[4 * STRIDE]).toBe(20)
  })

  it('is woven the same without a list for each spot', () => {
    const grid = new Mesh().grid(3, 2, (u, v) => [
      [u, v, 1],
      [0, 0, 1],
      u,
      v,
      u,
    ])
    const mesh = square()
    mesh.weave(3, 2, (u, v) => mesh.put(u, v, 1, 0, 0, 1, u, v, u))
    expect(mesh.data.slice(4 * STRIDE)).toEqual(grid.data)
    expect(mesh.corners.slice(6)).toEqual(grid.corners.map((spot) => spot + 4))
  })

  it('takes in another one as it is', () => {
    const mesh = square()
    mesh.join(square())
    expect([...mesh.corners.slice(6)]).toEqual([4, 5, 7, 4, 7, 6])
    expect(mesh.data.slice(4 * STRIDE)).toEqual(square().data)
  })

  it('keeps everything when it needs more room', () => {
    const mesh = new Mesh()
    for (let i = 0; i < 1000; i++) mesh.vertex([i, 0, 0], [0, 0, 1], 0, 0)
    const spots = [0, 499, 999]
    expect(mesh.size).toBe(1000)
    expect(spots.map((i) => mesh.data[i * STRIDE])).toEqual(spots)
    expect(spots.map((i) => mesh.corners[i])).toEqual(spots)
  })

  it('copies its own spots, however much room that needs', () => {
    const mesh = square()
    const { data } = mesh
    for (let i = 0; i < 100; i++) mesh.copy(data, STRIDE)
    expect(mesh.size).toBe(104)
    expect(mesh.data.slice(-STRIDE)).toEqual(data.slice(STRIDE, 2 * STRIDE))
  })
})
