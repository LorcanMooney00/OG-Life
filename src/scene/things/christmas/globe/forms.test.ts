import { expect, it } from 'vitest'
import { Mesh, STRIDE } from '../../../geometry'
import { seen } from './forms'

/** Each triangle by where its corners are. */
function trianglesOf({ data, corners }: Mesh) {
  const all: string[] = []
  for (let i = 0; i < corners.length; i += 3) {
    const spots = [0, 1, 2].map((n) => {
      const at = corners[i + n] * STRIDE
      return data.subarray(at, at + 3).join()
    })
    all.push(spots.join(' '))
  }
  return all
}

it('leaves for the back just what the front does without', () => {
  const ball = new Mesh()
  const outline = [10, 30, 50, 70, 90, 110, 130, 150, 170].map((turn) => {
    const [across, up] = [Math.sin, Math.cos].map((f) =>
      f((turn / 180) * Math.PI),
    )
    return [50 * across, -50 * up] as [number, number]
  })
  ball.lathe(outline, 0, 0, 0, 24)
  const [front, back] = [false, true].map((isRest) =>
    trianglesOf(seen(ball, new Mesh(), isRest)),
  )
  // The front takes in what one sees of it from a little to either side.
  expect(back.length).toBeGreaterThan(0)
  expect(front.length).toBeGreaterThan(back.length)
  expect([...front, ...back].sort()).toEqual(trianglesOf(ball).sort())
})
