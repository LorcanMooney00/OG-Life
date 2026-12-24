import { describe, expect, it } from 'vitest'
import type { ShoppingItem } from '../../types'
import { offers, pieces } from './offers'

const thing = (name: string, quantity: string, purchased: boolean) =>
  ({
    id: name,
    name,
    quantity,
    purchased,
    sortOrder: purchased ? 0 : 1,
    createdAt: '2026-12-01T10:00:00Z',
  }) as ShoppingItem

const items = [
  thing('Oat milk', '2', true),
  thing('Milk', '1', false),
  thing('Mince', '500g', true),
]
const names = (text: string) => offers(items, text).map(({ name }) => name)

describe('what is being written', () => {
  it.each([
    ['mi', '', null, 'Mi'],
    ['2 mi', '', '2', 'Mi'],
    ['bread, 2 mi', 'bread,', '2', 'Mi'],
    ['bread, ', 'bread,', null, ''],
    ['1,5l mi', '', '1.5l', 'Mi'],
  ])('%j', (text, before, amount, name) =>
    expect(pieces(text)).toEqual({ before, amount, name }),
  )

  it('is quick with a pasted line that is full of brackets', () => {
    const start = performance.now()
    expect(pieces('(a) milk '.repeat(200) + ', bread').name).toBe('Bread')
    expect(performance.now() - start).toBeLessThan(500)
  })
})

describe('words offered on the line', () => {
  it('puts what was written before in front, by how it begins', () =>
    expect(names('mi').slice(0, 3)).toEqual(['Milk', 'Mince', 'Oat milk']))

  it('offers no name twice, and six at most', () => {
    const all = names('mi')
    expect(new Set(all).size).toBe(all.length)
    expect(all.length).toBeLessThanOrEqual(6)
  })

  it('says what is on the list already', () =>
    expect(
      offers(items, 'mil').find(({ name }) => name === 'Milk')?.listed,
    ).toBe(true))

  it('keeps the amount it had, unless one is written', () => {
    const mince = (text: string) =>
      offers(items, text).find(({ name }) => name === 'Mince')?.quantity
    expect(mince('mi')).toBe('500g')
    expect(mince('2 mi')).toBeNull()
  })

  it('goes by the last thing on the line', () => {
    expect(names('milk, minc')[0]).toBe('Mince')
    expect(names('milk, ')).toEqual([])
    expect(names('')).toEqual([])
  })
})
