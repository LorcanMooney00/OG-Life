import { describe, expect, it } from 'vitest'
import { STRIDE } from '../../geometry'
import { BARE, LONG, marker } from './marker'

/** From where to where along the pen there is anything of it. */
function lengthOf(mesh: ReturnType<typeof marker>) {
  const along = mesh.data.filter((_, i) => i % STRIDE === 0)
  return [Math.min(...along), Math.max(...along)]
}

describe('a board marker', () => {
  it('is as long as the ledge has room for', () => {
    const [from, to] = lengthOf(marker('blue'))
    expect(from).toBeCloseTo(0, 0)
    expect(to).toBeCloseTo(BARE, 0)
  })

  it('has all of its cap at the end', () => {
    const [from, to] = lengthOf(marker('red', 0.2))
    expect(from).toBeCloseTo(0, 0)
    expect(to).toBeCloseTo(LONG, 0)
  })
})
