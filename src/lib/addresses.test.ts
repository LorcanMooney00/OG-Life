import { describe, expect, it } from 'vitest'
import { addressOf, bookAt } from './addresses'
import { books } from './notebooks'

describe('the address of each book', () => {
  it('opens the book it belongs to', () => {
    for (const { id, url } of books)
      if (id !== 'settings') expect(bookAt(url.split('?')[1] ?? '')).toBe(id)
  })

  it('can go on to one of its pages', () => {
    expect(addressOf('week')).toBe('/app?screen=week')
    expect(addressOf('calendar', { date: '2026-12-24' })).toBe(
      '/app?screen=calendar&date=2026-12-24',
    )
  })

  it('opens the Overview when there is no such book', () => {
    for (const search of ['', 'screen=', 'screen=diary', 'screen=settings'])
      expect(bookAt(search)).toBe('home')
  })
})

describe('addresses from when the calendar was one book', () => {
  it.each([
    ['screen=calendar', 'calendar'],
    ['screen=calendar&date=2026-12-24', 'calendar'],
    ['screen=calendar&date=2026-12-24&view=Day', 'calendar'],
    ['screen=calendar&view=Month', 'calendar'],
    ['screen=calendar&date=2026-12-21&view=Week', 'week'],
    ['screen=calendar&view=Agenda', 'upcoming'],
    ['screen=shopping&view=Week', 'shopping'],
  ])('%s opens %s', (search, book) => expect(bookAt(search)).toBe(book))
})

it('opens Goals where the Personal book was', () => {
  expect(bookAt('screen=personal')).toBe('goals')
})
