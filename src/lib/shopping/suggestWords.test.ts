import { describe, expect, it } from 'vitest'
import { suggestWords } from './suggestWords'

describe('words offered while typing', () => {
  it('waits for two letters', () => {
    for (const typed of ['', ' ', 'm', "b'", '7'])
      expect(suggestWords(typed)).toEqual([])
    expect(suggestWords('mi')[0]).toBe('Milk')
  })

  it('puts what begins with it before what has a word that does', () => {
    const words = suggestWords('bread', 40)
    const begins = words.map((word) => word.startsWith('Bread'))
    expect(words[0]).toBe('Bread')
    expect(words).toContain('Brown bread')
    expect(begins.lastIndexOf(true)).toBeLessThan(begins.indexOf(false))
  })

  it('offers the most usual first, whichever aisle it is in', () =>
    expect(suggestWords('ch').slice(0, 2)).toEqual([
      'Chicken',
      'Chicken fillets',
    ]))

  it.each([
    ['BARRYS', "Barry's"],
    ['creme fr', 'Crème fraîche'],
    ['washing up', 'Washing-up liquid'],
    ['yogu', 'Yoghurts'],
    ['yoghu', 'Yoghurts'],
    ['7u', '7up'],
  ])('%s offers %s', (typed, word) => expect(suggestWords(typed)[0]).toBe(word))

  it('has every word on one line, however the lists are broken up', () => {
    const letters = [...'abcdefghijklmnopqrstuvwxyz']
    const pairs = letters.flatMap((a) => letters.map((b) => a + b))
    const words = pairs.flatMap((pair) => suggestWords(pair, 2000))
    expect(words).toContain('Greek yoghurt')
    expect(words.filter((word) => /\s\s|[\r\n]/.test(word))).toEqual([])
  })

  it('offers six at most, or as many as are asked for', () => {
    expect(suggestWords('ch')).toHaveLength(6)
    expect(suggestWords('ch', 3)).toHaveLength(3)
    expect(suggestWords('xyz')).toEqual([])
  })
})
