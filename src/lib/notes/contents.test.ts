import { describe, expect, it } from 'vitest'
import {
  contentsPage,
  isAllTold,
  lastWritten,
  pagesForOverview,
  tornBy,
  type Shown,
} from './contents'
import type { News, Note, TornNote } from './note'

const now = new Date(2026, 11, 24, 12)
const at = (day: number, month: number, year = 2026, hour = 10) =>
  new Date(year, month - 1, day, hour).toISOString()
const who = (id: string) => (id === 'alex' ? 'You' : 'Sam')

const note = (
  id: string,
  body: string,
  signed: Record<string, string>,
  changes: Partial<Note> = {},
): Note => ({
  id,
  creator: Object.keys(signed)[0],
  createdAt: Object.values(signed)[0],
  body,
  signed,
  front: false,
  version: 1,
  ...changes,
})
const cork = 'Packing for Cork\n☑ Chargers\n☐ Boots\n# For Mam\n☐ Mince pies'
const notes = [
  note('tree', 'The tree stand is in the attic', { alex: at(28, 12, 2025) }),
  note(
    'boiler',
    'Boiler man\nPat comes on Thursdays.\n# If it drops\nOpen the grey tap',
    { alex: at(19, 12) },
    { front: true },
  ),
  note('key', 'Spare key is with Mrs Byrne', { sam: at(24, 12, 2026, 9) }),
  note('cork', cork, { alex: at(23, 12), sam: at(24, 12, 2026, 11) }),
  note('sofa', 'Sofa\nIt has to fit through the hall door', {
    alex: at(27, 10),
  }),
  note('films', '☐ Aftersun\n☑ Past Lives', { sam: at(22, 12) }),
]
const party: TornNote = {
  ...note('party', 'Party food\n☑ Crisps', { alex: at(5, 12) }),
  tornBy: 'sam',
  tornAt: at(20, 12),
}
const page = (shown: Partial<Shown> = {}, find?: string) =>
  contentsPage({ notes, torn: [party], news: {}, ...shown }, who, now, find)
const rowOf = (id: string, shown?: Partial<Shown>, find?: string) =>
  page(shown, find)
    .flatMap(({ rows }) => rows)
    .find((row) => row.id === id)!
const under = (id: string, shown?: Partial<Shown>, find?: string) =>
  rowOf(id, shown, find).under?.join('')
const withNews = (id: string, was: News['was']) =>
  under(id, { news: { [id]: { by: 'sam', was } } })

describe('contentsPage', () => {
  it('has the front pages first, then months with the last written on top', () => {
    expect(
      page().map(({ name, rows }) => [name, rows.map(({ id }) => id)]),
    ).toEqual([
      ['Kept at the front', ['boiler']],
      ['December', ['cork', 'key', 'films']],
      ['October', ['sofa']],
      ['December 2025', ['tree']],
    ])
  })
  it('has the day in the margin, once for each day', () => {
    const [front, december] = page()
    expect(front.rows[0].day).toBeUndefined()
    expect(
      december.rows.map(({ day, isToday, again }) => [day, isToday, again]),
    ).toEqual([
      ['24', true, false],
      ['24', true, true],
      ['22', false, false],
    ])
  })
  it('leaves out a page without words', () => {
    const bare = note('bare', '☐ \n', { alex: at(24, 12) })
    expect(page({ notes: [bare] })).toEqual([])
  })

  it('says what is left to tick, or how the page goes on', () => {
    expect(under('cork')).toBe('2 left: Boots, Mince pies')
    expect(under('boiler')).toBe('Pat comes on Thursdays. Open the grey tap')
    expect(under('key')).toBeUndefined()
    const done = note('x', 'Films\n☑ Past Lives', { sam: at(1, 12) })
    expect(under('x', { notes: [done] })).toBe('All ticked')
  })
  it('names a list without a name by its things, and says them once', () => {
    expect(rowOf('films').name.join('')).toBe('Aftersun, Past Lives')
    expect(under('films')).toBe('1 left')
    expect(withNews('films', null)).toBe('New from Sam')
  })

  it('tells what someone else did instead', () => {
    expect(withNews('key', null)).toBe('New from Sam')
    expect(withNews('sofa', null)).toBe(
      'New from Sam: It has to fit through the hall door',
    )
    expect(withNews('cork', undefined)).toBe('Sam wrote here')
    expect(withNews('cork', cork.replace('\n☐ Mince pies', ''))).toBe(
      'Sam added: Mince pies',
    )
    expect(withNews('cork', cork.replace('Boots', 'Boot'))).toBe(
      'Sam changed: Boots',
    )
    expect(withNews('cork', cork + '\n☐ Her present')).toBe(
      'Sam crossed out: Her present',
    )
    expect(rowOf('key', { news: { key: { by: 'sam', was: null } } }).look).toBe(
      'news',
    )
  })
  it('tells what was there when nothing is left of it', () => {
    expect(withNews('key', cork)).toBe(
      'Sam crossed out: Packing for Cork, Chargers, Boots, For Mam, Mince pies',
    )
  })
  it('does not tell of ticks', () => {
    const was = cork.replace('☑ Chargers', '☐ Chargers')
    expect(withNews('cork', was)).toBe('2 left: Boots, Mince pies')
  })
})

describe('contentsPage, looking for something', () => {
  const found = (find: string) =>
    page({}, find).flatMap(({ rows }) => rows.map(({ id }) => id))
  it('finds words in any order, the day, the month and the person', () => {
    expect(found('door the hall')).toEqual(['sofa'])
    expect(found('oct')).toEqual(['sofa'])
    expect(found('24 dec')).toEqual(['cork', 'key'])
    expect(found('24th dec sam pies')).toEqual(['cork'])
    expect(found('2025')).toEqual(['tree'])
    expect(found('zebra')).toEqual([])
  })
  it('shows the line it is on, and opens the page there', () => {
    const row = rowOf('sofa', {}, 'door')
    expect(row.under).toEqual(['It has to fit through the hall ', 'door', ''])
    expect(row).toMatchObject({ look: 'found', openAt: 1 })
  })
  it('marks a word in the name, and says below it how the page goes on', () => {
    const row = rowOf('boiler', {}, 'boiler')
    expect(row.name).toEqual(['', 'Boiler', ' man'])
    expect(row.under![0]).toBe('Pat comes on Thursdays. Open the grey tap')
    expect(row.openAt).toBeUndefined()
  })
  it('opens a list that is named by its things at the one that was found', () => {
    expect(rowOf('films', {}, 'past').openAt).toBe(1)
  })
  it('finds torn-out pages, and says who tore them out', () => {
    const [group] = page({}, 'crisps')
    expect(group.name).toBe('Torn out')
    expect(group.rows[0]).toMatchObject({
      id: 'party',
      torn: true,
      under: ['Sam tore it out on 20 Dec', '', ''],
    })
  })
})

describe('lastWritten', () => {
  it('is the page that was written on last, by anyone', () => {
    const bare = note('bare', '', { alex: at(24, 12, 2026, 11) })
    expect(lastWritten([bare, ...notes])).toBe('cork')
    expect(lastWritten([])).toBeUndefined()
  })
})

describe('tornBy', () => {
  it('reads on, however long ago it was', () => {
    const just = new Date(2026, 11, 24, 11, 59, 50).toISOString()
    expect(tornBy({ ...party, tornBy: 'alex', tornAt: just }, who, now)).toBe(
      'You tore it out just now',
    )
  })
})

describe('isAllTold', () => {
  const [tree, boiler] = notes
  const long = 'Long words '.repeat(9)

  it('is so of one line that fits in three rows', () => {
    expect(isAllTold(tree, { by: 'sam', was: null })).toBe(true)
    expect(isAllTold(boiler, { by: 'sam', was: null })).toBe(false)
    expect(isAllTold({ ...tree, body: long }, { by: 'sam', was: null })).toBe(
      false,
    )
  })

  it('is not so of what is left of a longer page', () => {
    expect(isAllTold(tree, { by: 'sam', was: 'The tree' })).toBe(true)
    expect(isAllTold(tree, { by: 'sam', was: boiler.body })).toBe(false)
    expect(isAllTold(tree, { by: 'sam', was: long })).toBe(false)
  })
})

describe('the pages on the Overview', () => {
  const shown = (news: Shown['news'], pages = notes) =>
    pagesForOverview({ notes: pages, torn: [party], news }, who, now)
      .map(({ id }) => id)
      .join()
  it('are those with news, and then those at the front', () => {
    const news = { sofa: { by: 'sam' }, films: { by: 'sam' } }
    expect(shown(news)).toBe('films,sofa,boiler')
  })
  it('are never any others', () => {
    expect(shown({})).toBe('boiler')
    const others = notes.filter(({ front }) => !front)
    expect(shown({ party: { by: 'sam' } }, others)).toBe('')
  })
  it('have one with news only once', () => {
    expect(shown({ boiler: { by: 'sam' } })).toBe('boiler')
  })
  it('are not those that only had their boxes ticked', () => {
    const was = cork.replace('☐ Boots', '☑ Boots')
    expect(shown({ cork: { by: 'sam', was } })).toBe('boiler')
  })
})
