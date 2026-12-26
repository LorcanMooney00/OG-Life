import { expect, it } from 'vitest'
import { signOf, type Named } from './nameOf'

const column = (name: string, more = 0, isNews = false): Named => ({
  ...{ name, more, isNews },
})
/** Shopping has three columns, and all of the last one was ticked off just now. */
const board = [
  column('Today · 4'),
  column('Goals'),
  column('Shopping · 30'),
  column('Shopping · 30', 19),
  column(''),
  column('Notes'),
]
const words = (at: number, way: -1 | 1) => signOf(board, at, way)?.words

it('names what is right beside a column', () => {
  expect(words(1, -1)).toBe('Today · 4')
  expect(words(1, 1)).toBe('Shopping · 30')
  expect(signOf(board, 1, 1)?.to).toBe(2)
})
it('says how much more there is of a list that goes on, and on the way back its name', () => {
  expect(words(2, 1)).toBe('19 more')
  expect(words(3, -1)).toBe('Shopping · 30')
})
it('leads past a column with nothing in it', () => {
  expect(signOf(board, 3, 1)).toMatchObject({ words: 'Notes', to: 5 })
})
it('has nothing to say at the ends of the board', () => {
  expect(words(0, -1)).toBeUndefined()
  expect(words(5, 1)).toBeUndefined()
})
it('says first what is new, however far away that is', () => {
  const news = board.with(5, column('Notes', 0, true))
  const sign = { words: 'Notes', isNews: true, to: 5 }
  expect(signOf(news, 1, 1)).toEqual(sign)
  expect(signOf(news, 1, -1)?.words).toBe('Today · 4')
})
