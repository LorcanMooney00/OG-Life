import { describe, expect, it } from 'vitest'
import { indexOf } from './addresses'
import { bindings, clothOf } from './bindings'
import { books, cloths, lookOf, tabs, together, volumes } from './notebooks'

const me = { name: 'Alex' }
const sam = { name: 'Sam' }

describe('notebooks', () => {
  it('joins names the way you would write them', () => {
    expect(together(['Alex'])).toBe('Alex')
    expect(together(['Alex', 'Sam'])).toBe('Alex & Sam')
    expect(together(['Alex', 'Sam', 'Jo'])).toBe('Alex, Sam & Jo')
  })
  it('has a binding for every book, each in a cloth of its own', () => {
    expect(bindings).toHaveLength(books.length)
    expect(new Set(bindings.map((b) => b.cloth)).size).toBe(books.length)
    for (const { cloth } of bindings)
      expect(cloths.map(([, colour]) => colour)).toContain(cloth)
  })
  it('keeps the original books until something is changed', () => {
    const look = lookOf({ title: '' }, me, [sam])
    expect(look.covers.map((c) => c.cloth)).toEqual(
      volumes.map((_, i) => clothOf(i)),
    )
    expect(look.covers[indexOf('shopping')]).toMatchObject({
      name: 'Shopping',
      plate: 'Alex & Sam',
    })
    expect([look.hand, look.paper]).toEqual(['everyday', 'plain'])
  })
  it('uses the chosen name, cloth and space name', () => {
    const { covers } = lookOf(
      {
        title: 'The Burrow',
        books: { shopping: { name: ' Groceries ', cloth: cloths[6][1] } },
      },
      me,
      [sam],
    )
    expect(covers[indexOf('shopping')]).toEqual({
      name: 'Groceries',
      cloth: cloths[6][1],
      plate: 'The Burrow',
      owner: 'Alex & Sam',
    })
  })
  it('has no book for the Overview, whatever that was called once', () => {
    expect(books.map(({ label }) => label)).not.toContain('Overview')
    expect(tabs[0].label).toBe('Overview')
    const saved = { home: { name: 'Hub', cloth: cloths[6][1] } }
    const prefs = { title: '', books: saved } as Parameters<typeof lookOf>[0]
    const { name, cloth } = lookOf(prefs, me, []).covers[indexOf('home')]
    expect([name, cloth]).toEqual(['Overview', '#1f4238'])
  })
  it('offers lined paper', () => {
    expect(lookOf({ title: '', paper: 'lined' }, me, []).paper).toBe('lined')
  })
  it('ignores saved choices it does not recognise', () => {
    const saved = {
      title: '',
      hand: 'toString',
      paper: 'gone',
      books: { goals: { name: '  ', cloth: 'red' } },
    } as unknown as Parameters<typeof lookOf>[0]
    const look = lookOf(saved, me, [])
    expect([look.hand, look.paper]).toEqual(['everyday', 'plain'])
    expect(look.covers[indexOf('goals')]).toMatchObject({
      name: 'Goals',
      cloth: bindings[indexOf('goals')].cloth,
    })
  })
})
