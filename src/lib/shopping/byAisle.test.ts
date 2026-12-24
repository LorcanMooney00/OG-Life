import { describe, expect, it } from 'vitest'
import type { ShoppingItem } from '../../types'
import { aisles, type AisleId } from './aisles'
import { aisleFor, byAisle, canMove, inOrder } from './byAisle'

const thing = (name: string, aisle?: ShoppingItem['aisle']): ShoppingItem => ({
  id: name,
  name,
  quantity: '1',
  purchased: false,
  sortOrder: 1,
  createdAt: '2026-12-24T09:00:00Z',
  aisle,
})
const usual = aisles.map(({ id }) => id)
const order = (chosen?: AisleId[]) => inOrder(chosen).map(({ id }) => id)
const gone = 'garden' as AisleId

describe('the aisle a thing is in', () => {
  it('goes by its name until someone moves it', () => {
    expect(aisleFor(thing('Milk'))).toBe('dairy')
    expect(aisleFor(thing('Milk', null))).toBe('dairy')
    expect(aisleFor(thing('Milk', 'chilled'))).toBe('chilled')
  })
  it('goes by its name again if the app no longer has that aisle', () =>
    expect(aisleFor(thing('Milk', gone))).toBe('dairy'))
})

describe('the order of the aisles', () => {
  it('is the usual one until someone chooses', () =>
    expect(order()).toEqual(usual))
  it('puts the ones that were not chosen last, in their usual order', () => {
    const chosen: AisleId[] = ['frozen', 'dairy']
    expect(order(chosen)).toEqual([
      ...chosen,
      ...usual.filter((id) => !chosen.includes(id)),
    ])
  })
  it('has every aisle once, whatever was saved', () => {
    const next = order(['pets', gone, 'pets', 'bakery'])
    expect(next.slice(0, 2)).toEqual(['pets', 'bakery'])
    expect([...next].sort()).toEqual([...usual].sort())
  })
})

describe('sorting things by aisle', () => {
  const list = [
    thing('Milk'),
    thing('Bananas'),
    thing('Butter'),
    thing('Something from Nana'),
    thing('Something for Nana', gone),
  ]
  const shown = (chosen?: AisleId[]) =>
    byAisle(list, chosen).map(({ name, things }) => [
      name,
      ...things.map((item) => item.name),
    ])
  it('leaves out empty aisles, and keeps the order inside them', () =>
    expect(shown()).toEqual([
      ['Fruit & veg', 'Bananas'],
      ['Dairy', 'Milk', 'Butter'],
      ['Other', 'Something from Nana', 'Something for Nana'],
    ]))
  it('follows the order someone chose, and loses nothing', () => {
    expect(shown(['dairy']).map(([name]) => name)).toEqual([
      'Dairy',
      'Fruit & veg',
      'Other',
    ])
    expect(shown(['dairy']).flat()).toHaveLength(list.length + 3)
  })
  it('has nothing to show for an empty list', () =>
    expect(byAisle([])).toEqual([]))
})

it('offers another aisle only once the database can keep one', () => {
  expect(canMove([])).toBe(false)
  expect(canMove([thing('Milk'), thing('Bread')])).toBe(false)
  // Something just written has none yet, so one row that has will do.
  expect(canMove([thing('Milk'), thing('Bread', null)])).toBe(true)
  expect(canMove([thing('Milk', 'chilled')])).toBe(true)
})
