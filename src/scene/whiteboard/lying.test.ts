import { describe, expect, it } from 'vitest'
import type { Program } from '../program'
import { SOME_ROOM, type Pens, type Plan } from '../room/plan'
import { LEDGE } from './ledge'
import { bindLying, lyingOn } from './lying'

const withPens = (pens: Pens): Plan => ({ ...SOME_ROOM, pens })
const namesOn = (pens: Pens) => lyingOn(withPens(pens)).map(({ name }) => name)
const { left, right, foot, front } = SOME_ROOM.board

describe('the ledge', () => {
  it('has a pen under what is written with it', () => {
    const all = ['blue', 'cap', 'green', 'red', 'eraser', 'black']
    expect(namesOn({ blue: 1500, green: 2500, black: 3000 })).toEqual(all)
    expect(namesOn({ green: 2500 })).toEqual(['green', 'red', 'eraser'])
  })

  it('has the red pen and the eraser even if nothing is written in green', () => {
    const lying = lyingOn(withPens({}))
    expect(lying.map(({ name }) => name)).toEqual(['red', 'eraser'])
    for (const { x } of lying)
      expect(Math.abs(x - (left + right) / 2)).toBeLessThan(100)
  })

  // From one column of the board to the next on a phone, a laptop and a wide screen.
  it.each([328, 358, 377, 424])(
    'has room between any two things, with a column every %i',
    (step) => {
      const pens = { blue: 1500, green: 1500 + step, black: 1500 + 2 * step }
      const ends = lyingOn(withPens(pens)).map(({ x, half, thick, turn }) => {
        const a = (turn * Math.PI) / 180
        const reach =
          half * Math.abs(Math.cos(a)) + thick * Math.abs(Math.sin(a))
        return [x - reach, x + reach]
      })
      ends.sort((a, b) => a[0] - b[0])
      for (let i = 1; i < ends.length; i++)
        expect(ends[i][0] - ends[i - 1][1]).toBeGreaterThan(6)
    },
  )
})

it('tells a shader about what is there, and about nothing else', () => {
  const told: Record<string, number | number[]> = {}
  const gl = {
    uniform4fv: (at: string, all: Float32Array) => (told[at] = [...all]),
    uniform1f: (at: string, n: number) => (told[at] = n),
  }
  bindLying(
    gl as unknown as WebGL2RenderingContext,
    { at: (name: string) => name } as unknown as Program,
    withPens({ green: 2500 }),
  )
  const bars = told.bars as number[]
  expect(told.ledge).toBe(foot + LEDGE.top)
  expect(bars[0]).toBe(2500 - 88)
  expect(bars[1]).toBeGreaterThan(front + LEDGE.from)
  expect(bars[1]).toBeLessThan(front + LEDGE.lip)
  // Three things, and nothing where the others would be.
  expect(bars.filter((_, i) => i % 4 === 2 && bars[i] > 0)).toHaveLength(3)
  expect(bars.slice(12)).toEqual(Array(12).fill(0))
})
