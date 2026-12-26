import { expect, it } from 'vitest'
import { signOf, type Named } from './nameOf'

const column = (name: string, more = 0): Named => ({ name, more })
/** All of this week was ticked off just now, and Shopping has two columns. */
const board = [
  column('Upcoming · 7'),
  column(''),
  column('Today · 4'),
  column('Goals'),
  column('Shopping · 30'),
  column('Shopping · 30', 19),
]
const words = (at: number, way: -1 | 1) => signOf(board, at, way)?.words

it('names what is right beside a column', () => {
  expect(words(3, -1)).toBe('Today · 4')
  expect(words(3, 1)).toBe('Shopping · 30')
  expect(signOf(board, 3, 1)?.to).toBe(4)
})
it('says how much more there is of a list that goes on, and on the way back its name', () => {
  expect(words(4, 1)).toBe('19 more')
  expect(words(5, -1)).toBe('Shopping · 30')
})
it('leads past a column with nothing in it', () => {
  expect(signOf(board, 2, -1)).toEqual({ words: 'Upcoming · 7', to: 0 })
})
it('has nothing to say at the ends of the board', () => {
  expect(words(0, -1)).toBeUndefined()
  expect(words(5, 1)).toBeUndefined()
})
