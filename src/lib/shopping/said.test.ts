import { describe, expect, it } from 'vitest'
import type { ShoppingItem } from '../../types'
import { write } from './list'
import type { Written } from './readLine'
import { said } from './said'

const thing = (
  name: string,
  changes: Partial<ShoppingItem> = {},
): ShoppingItem => ({
  id: name,
  name,
  quantity: '1',
  purchased: false,
  sortOrder: 1,
  createdAt: '2026-12-24T09:00:00Z',
  ...changes,
})
const list = [
  thing('Milk', { quantity: '2' }),
  thing('Bread'),
  thing('Butter'),
  thing('Eggs'),
  thing('Mince', { purchased: true, boughtAt: '2026-12-17T18:00:00Z' }),
]
/** "2 Milk" is two of them, and "Milk" says nothing about how many. */
const say = (...words: string[]) => {
  const things = words.map((word): Written => {
    const [, quantity = null, name] = word.match(/^(?:(\d+g?) )?(.+)$/)!
    return { name, quantity }
  })
  return said(list, write(list, things), things)
}

describe('one thing', () => {
  it('says where to look for it', () => {
    expect(say('Bananas')).toBe('Bananas, in Fruit & veg')
    expect(say('Something from Nana')).toBe('Something from Nana, in Other')
  })
  it('says so too for what was bought before', () =>
    expect(say('Mince')).toBe('Mince, in Meat & fish'))
  it('goes by the aisle someone moved it to', () => {
    const moved = [thing('Mince', { purchased: true, aisle: 'frozen' })]
    const things = [{ name: 'mince', quantity: null }]
    expect(said(moved, write(moved, things), things)).toBe('mince, in Frozen')
  })
  it('says that it is on the list already, or its new amount', () => {
    expect(say('milk')).toBe('Already on the list: milk')
    expect(say('4 Milk')).toBe('Milk, now ×\u20094')
    expect(say('500g Butter')).toBe('Butter, now 500g')
    expect(say('1 Milk')).toBe('Milk, now just one')
  })
})

describe('several things', () => {
  it('counts them', () =>
    expect(say('Bananas', 'Mince', '3 Lemons')).toBe('3 written down'))
  it('names what was on the list already', () => {
    expect(say('Bananas', 'Milk', 'Lemons')).toBe(
      '2 written down. Already on the list: Milk',
    )
    expect(say('Milk', 'Bread')).toBe('Already on the list: Milk, Bread')
  })
  it('counts a new amount as written down', () => {
    expect(say('4 Milk', 'Bananas')).toBe('2 written down')
    expect(say('4 Milk', 'Bread')).toBe(
      '1 written down. Already on the list: Bread',
    )
    expect(say('4 Milk', '2 Bread')).toBe('2 written down')
  })
  it('stays short', () => {
    expect(say('Milk', 'Bread', 'Butter')).toBe(
      'Already on the list: Milk, Bread, Butter',
    )
    expect(say('Milk', 'Bread', 'Butter', 'Eggs')).toBe(
      'Already on the list: Milk, Bread and 2 more',
    )
  })
})

it('has nothing to say about nothing', () => expect(say()).toBe(''))
