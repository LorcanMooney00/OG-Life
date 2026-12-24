import { describe, expect, it } from 'vitest'
import { asked, cut, plain } from './search'

describe('plain', () => {
  it('leaves out what nobody is sure of', () => {
    expect(plain('Wi-Fi at Séamus’s Café')).toBe('wifi at seamuss cafe')
  })
})

describe('asked', () => {
  it('takes each word on its own, without the small ones', () => {
    expect(asked('  the paint for the Hall ')).toEqual(['paint', 'hall'])
  })
  it('keeps small words when there are no others', () => {
    expect(asked('about the')).toEqual(['about', 'the'])
  })
  it('leaves out the stops and commas that phones put in', () => {
    expect(asked('milk, eggs. ')).toEqual(['milk', 'eggs'])
    expect(asked('1.5')).toEqual(['1.5'])
  })
  it('asks for nothing when nothing is written', () => {
    expect(asked(' ')).toEqual([])
  })
})

describe('cut', () => {
  const line = 'It has to fit through the hall door, so no wider than 86 cm'
  it('cuts around the word that was found', () => {
    expect(cut(line, ['door'], 34)).toEqual([
      'It has to fit through the hall ',
      'door',
      ', so no wider than 86 cm',
    ])
  })
  it('begins shortly before a word that is far along', () => {
    const [before, found] = cut(line, ['wider'], 34)
    expect(before).toBe('… through the hall door, so no ')
    expect(found).toBe('wider')
  })
  it('finds words that are written in another way', () => {
    expect(cut('The Wi-Fi in the Café', ['wifi'], 34)[1]).toBe('Wi-Fi')
    expect(cut('The Wi-Fi in the Café', ['cafe'], 34)[1]).toBe('Café')
    expect(cut('Cafe\u0301 by the river', ['cafe'], 34)).toEqual([
      '',
      'Café',
      ' by the river',
    ])
    expect(cut('🎄 Sam’s mam', ['sams'], 34)).toEqual(['🎄 ', 'Sam’s', ' mam'])
  })
  it('takes the first word that is there, and the whole line without one', () => {
    expect(cut(line, ['roof', 'hall'], 34)[1]).toBe('hall')
    expect(cut(line, ['roof'], 34)).toEqual([line, '', ''])
    expect(cut(line, [], 34)).toEqual([line, '', ''])
  })
})
