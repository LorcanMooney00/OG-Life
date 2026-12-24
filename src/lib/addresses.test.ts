import { describe, expect, it } from 'vitest'
import { addressNow, addressOf, bookAt, placeAt, todosIn } from './addresses'
import { parseYmd } from './date'
import { books } from './notebooks'

describe('the address of each book', () => {
  it('opens the book it belongs to', () => {
    for (const { id, url } of books)
      if (id !== 'settings') expect(bookAt(url.split('?')[1] ?? '')).toBe(id)
  })

  it('can go on to one of its pages', () => {
    expect(addressOf('calendar', { date: '2026-12-24' })).toBe(
      '/app?screen=calendar&date=2026-12-24',
    )
  })

  it('has two pages in the Calendar', () => {
    expect(placeAt('screen=calendar&date=2026-12-24')).toBe('calendar')
    const agenda = addressOf('agenda', { date: '2026-12-24' }).split('?')[1]
    expect(placeAt(agenda)).toBe('agenda')
    expect(bookAt(agenda)).toBe('calendar')
    expect(placeAt('screen=goals&page=agenda')).toBe('goals')
  })

  it('opens the Overview when there is no such book', () => {
    for (const search of ['', 'screen=', 'screen=diary', 'screen=settings'])
      expect(bookAt(search)).toBe('home')
  })
})

describe('the to-dos of a week', () => {
  const today = parseYmd('2026-12-24')

  it.each([
    ['2026-12-20', 'calendar'],
    ['2026-12-21', 'agenda'],
    ['2026-12-27', 'agenda'],
    ['2026-12-28', 'calendar'],
  ])('of %s are in %s', (day, book) =>
    expect(todosIn(parseYmd(day), today)).toBe(book),
  )
})

describe('addresses from before the books were what they are now', () => {
  const today = parseYmd('2026-12-24')

  it.each([
    // The calendar as one book with four views, which alerts still go by.
    [
      '?screen=calendar&date=2026-12-21&view=Week',
      '/app?screen=calendar&page=agenda&date=2026-12-21&view=Week',
    ],
    [
      '?screen=calendar&date=2027-01-11&view=Week',
      '/app?screen=calendar&date=2027-01-11&view=Week',
    ],
    ['?screen=calendar&view=Agenda', '/app?screen=calendar&page=agenda'],
    [
      '?screen=calendar&view=Agenda&date=2027-01-09',
      '/app?screen=calendar&page=agenda&date=2027-01-09',
    ],
    // What is upcoming as a book of its own.
    ['?screen=upcoming', '/app?screen=calendar&page=agenda'],
    [
      '?screen=upcoming&date=2027-01-09',
      '/app?screen=calendar&page=agenda&date=2027-01-09',
    ],
    [
      '?screen=upcoming&date=2026-12-20',
      '/app?screen=calendar&date=2026-12-20',
    ],
    [
      '?screen=upcoming&date=2026-12-28&view=Week',
      '/app?screen=calendar&date=2026-12-28&view=Week',
    ],
    [
      '?screen=upcoming&date=2026-11-02&view=Week',
      '/app?screen=calendar&date=2026-11-02&view=Week',
    ],
    // The week as a book of its own.
    [
      '?screen=week',
      '/app?screen=calendar&page=agenda&date=2026-12-24&view=Week',
    ],
    [
      '?screen=week&date=2027-01-01',
      '/app?screen=calendar&date=2027-01-01&view=Week',
    ],
    [
      '?screen=week&date=2026-11-30',
      '/app?screen=calendar&date=2026-11-30&view=Week',
    ],
    // Reminders had pages of their own in Notes.
    ['?screen=notes&filter=Reminders', '/app?screen=calendar&page=agenda'],
    ['?screen=notes&filter=Done', '/app?screen=calendar&page=agenda'],
    // Their alerts still say so, for whoever has that version of the app.
    ['?screen=notes&view=Reminders', '/app?screen=calendar&page=agenda'],
    // There was a page to try, before the Notes book was there.
    ['?screen=notes&entry=practice', '/app?screen=notes'],
    // Goals was the Personal book.
    ['?screen=personal', '/app?screen=goals'],
    ['?screen=personal&date=2026-12-21', '/app?screen=goals&date=2026-12-21'],
    [
      '?screen=week&date=soon',
      '/app?screen=calendar&page=agenda&date=2026-12-24&view=Week',
    ],
  ])('%s leads to %s', (search, address) => {
    expect(addressNow(search, today)).toBe(address)
    // Once there, it stays there.
    expect(addressNow(address.slice('/app'.length), today)).toBe(address)
  })

  it.each([
    '',
    '?add=1',
    '?screen=calendar',
    '?screen=calendar&date=2026-12-24',
    '?screen=calendar&date=2026-12-24&view=Day',
    '?screen=calendar&page=agenda',
    '?screen=shopping&view=Week',
  ])('leaves %s alone', (search) =>
    expect(addressNow(search, today)).toBe('/app' + search),
  )
})
