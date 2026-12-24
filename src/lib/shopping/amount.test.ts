import { describe, expect, it } from 'vitest'
import { isLong, noted, step } from './amount'

describe('the note beside a word', () => {
  it.each([
    ['2', '×\u20092'],
    [' 2 ', '×\u20092'],
    ['1,5', '×\u20091,5'],
    ['1.5', '×\u20091.5'],
    ['12', '×\u200912'],
    ['2 tins', '2 tins'],
    ['500g', '500g'],
    ['2-3', '2-3'],
    ['½', '½'],
    [' the dark ones ', 'the dark ones'],
  ])('writes "%s" as "%s"', (quantity, note) =>
    expect(noted(quantity)).toBe(note),
  )
  it('says nothing about one of something', () => {
    for (const one of ['1', ' 1 ', '', '  ', null, undefined])
      expect(noted(one)).toBe('')
  })
  it('goes under the word once it is too long to stand beside it', () => {
    for (const short of ['', noted('12'), '6 bottles'])
      expect(isLong(short)).toBe(false)
    for (const long of ['10 bottles', 'the dark ones'])
      expect(isLong(long)).toBe(true)
  })
})

describe('one more and one fewer', () => {
  it('counts whole numbers', () => {
    expect(step('2', 1)).toBe('3')
    expect(step('2', -1)).toBe('1')
    expect(step(' 2 ', 1)).toBe('3')
    expect(step('9', 1)).toBe('10')
    expect(step('10', -1)).toBe('9')
  })
  it('stops at one, as none is not on the list', () =>
    expect(step('1', -1)).toBeUndefined())
  it('has nothing to count in any other note', () => {
    for (const note of ['1,5', '1.5', '2 tins', '500g', '2-3', '½', '-2', ''])
      expect([step(note, 1), step(note, -1)]).toEqual([undefined, undefined])
  })
})
