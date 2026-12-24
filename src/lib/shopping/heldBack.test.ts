import { describe, expect, it } from 'vitest'
import type { ShoppingItem } from '../../types'
import { asShown, holdBack, withTapped, type Held } from './heldBack'
import { circle, crossOut, putBack, takeOff, uncircle } from './list'

const thing = (id: string, more?: Partial<ShoppingItem>): ShoppingItem => ({
  id,
  name: id,
  quantity: '1',
  purchased: false,
  sortOrder: 1,
  createdAt: '2026-01-01T10:00:00Z',
  ...more,
})
const milk = thing('Milk')
const bread = thing('Bread', { purchased: true })
const items = [milk, bread]
const none: Held = new Map()

/** What the page shows after each change. "sam" is one that was made elsewhere. */
function after(...steps: ['here' | 'sam', ShoppingItem[]][]) {
  let was = items
  let held = none
  for (const [who, next] of steps) {
    held = holdBack(held, was, next, who === 'sam')
    was = next
  }
  return asShown(was, held)
}

describe('what the other person changes', () => {
  it('waits, and what was there stays there', () => {
    expect(after(['sam', [...items, thing('Eggs')]])).toEqual(items)
    expect(after(['sam', circle(items, 'Bread')])).toEqual(items)
    expect(after(['sam', takeOff(items, 'Milk')])).toEqual(items)
    expect(after(['sam', [bread]])).toEqual([bread, milk])
    expect(after(['sam', [{ ...milk, aisle: 'pets' }, bread]])).toEqual(items)
  })

  it('shows at once when it is crossed out, as that moves nothing', () => {
    const next = crossOut(items, 'Milk')
    expect(after(['sam', next])).toEqual(next)
    const more = [{ ...milk, quantity: '2' }, bread]
    expect(after(['sam', more], ['sam', next])).toEqual(next)
  })

  it('does not hold up what is changed here, before or after it', () => {
    const eggs = [...items, thing('Eggs')]
    const both = crossOut(eggs, 'Milk')
    expect(after(['sam', eggs], ['here', both])).toEqual(both.slice(0, 2))
    const circled = circle(circle(items, 'Bread'), 'Bread')
    expect(after(['sam', circle(items, 'Bread')], ['here', circled])).toEqual(
      circled,
    )
  })

  it('still waits when the same list is read again', () => {
    const eggs = [...items, thing('Eggs')]
    const again = eggs.map((item) => ({ ...item }))
    expect(after(['sam', eggs], ['sam', again])).toEqual(items)
  })
})

describe('a tap on what the page still shows', () => {
  it('writes it again if they have rubbed it out', () => {
    const [again] = circle(withTapped([], bread), 'Bread')
    expect(again).toMatchObject({ name: 'Bread', purchased: false })
    const [struck] = crossOut(withTapped([], milk), 'Milk')
    expect(struck).toMatchObject({ purchased: true, sortOrder: 1 })
  })

  it('crosses it out where it stands if they have taken it off', () => {
    const milk = thing('Milk', { sortOrder: 7 })
    const off = uncircle([milk, bread], 'Milk')
    expect(off[0].sortOrder).toBe(0)
    const next = crossOut(withTapped(off, milk), 'Milk')
    expect(next[0]).toMatchObject({ purchased: true, sortOrder: 7 })
    expect(next[1]).toBe(bread)
  })

  it('leaves alone what they have done with it otherwise', () => {
    const now = putBack(crossOut(items, 'Milk'), 'Milk')
    expect(withTapped(now, milk)).toBe(now)
  })
})

it('gives the list itself when nothing waits', () => {
  expect(asShown(items, none)).toBe(items)
})
