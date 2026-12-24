import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShoppingItem } from '../../types'
import { boughtToday, eachOnce, nameKey, toGet } from './list'

const thing = (
  id: string,
  changes: Partial<ShoppingItem> = {},
): ShoppingItem => ({
  id,
  name: id,
  quantity: '1',
  purchased: false,
  sortOrder: 1,
  createdAt: '2026-12-01T09:00:00Z',
  ...changes,
})
const bought = (id: string, boughtAt: string, sortOrder = 1) =>
  thing(id, { purchased: true, boughtAt, sortOrder })
const ids = (items: ShoppingItem[]) => items.map(({ id }) => id)

const lastWeek = '2026-12-17T18:00:00Z'
const now = new Date('2026-12-24T11:00:00Z')

beforeEach(() => void vi.stubEnv('TZ', 'Europe/Dublin'))
afterEach(() => void vi.unstubAllEnvs())

it('knows a name whatever its capitals, spaces and apostrophe', () => {
  // An iPhone writes a curly one, and most Android keyboards a straight one.
  expect(nameKey(' BARRY’S \u00a0 tea ')).toBe(nameKey("Barry's tea"))
  expect(nameKey('Egg')).not.toBe(nameKey('Eggs'))
})

describe('what there is to get', () => {
  const list = [
    thing('second', { sortOrder: 5 }),
    bought('milk', lastWeek, 3),
    thing('first', { sortOrder: 2 }),
  ]
  it('stands in the order it was written', () =>
    expect(ids(toGet(list))).toEqual(['first', 'second']))
  it('has what was just crossed out where it stood, if asked for', () =>
    expect(ids(toGet(list, new Set(['milk'])))).toEqual([
      'first',
      'milk',
      'second',
    ]))
  it('leaves the order alone when both people were at the same place', () =>
    expect(ids(toGet([thing('mine'), thing('theirs')]))).toEqual([
      'mine',
      'theirs',
    ]))
})

describe('what was bought today', () => {
  it.each([
    ['in winter', '2026-12-24T23:59:00Z', '2026-12-25T00:01:00Z'],
    ['in summer time', '2026-07-14T22:59:00Z', '2026-07-14T23:01:00Z'],
  ])('changes at midnight in Dublin, %s', (_, before, after) => {
    const list = [bought('before', before), bought('after', after)]
    expect(ids(boughtToday(list, new Date(before)))).toEqual(['before'])
    expect(ids(boughtToday(list, new Date(after)))).toEqual(['after'])
  })
  it('has the last one first', () => {
    const list = [
      bought('nine', '2026-12-24T09:00:00Z'),
      bought('ten', '2026-12-24T10:00:00.5+00:00'),
    ]
    expect(ids(boughtToday(list, now))).toEqual(['ten', 'nine'])
  })
  it('leaves out what is on the list again, or has no day', () => {
    const list = [
      thing('back', { boughtAt: now.toISOString() }),
      thing('from an older copy', { purchased: true }),
      thing('not known', { purchased: true, boughtAt: null }),
    ]
    expect(boughtToday(list, now)).toEqual([])
  })
  it('has a name once that both people wrote, and not if it is on the list', () => {
    const early = bought('mine', '2026-12-24T09:00:00Z')
    const late = bought('theirs', '2026-12-24T10:00:00Z')
    for (const row of [early, late]) row.name = 'Milk'
    expect(ids(boughtToday([early, late], now))).toEqual(['theirs'])
    const back = { ...late, purchased: false }
    expect(boughtToday([early, back], now)).toEqual([])
    // One that was only taken off says nothing about the one that was bought.
    const off = thing('off', { name: 'Milk', purchased: true, sortOrder: 0 })
    off.createdAt = now.toISOString()
    expect(ids(boughtToday([early, off], now))).toEqual(['mine'])
  })
})

describe('every name once', () => {
  it('takes the row on the list, or else the one bought last', () => {
    const old = bought('old', lastWeek)
    const newer = bought('newer', now.toISOString())
    const listed = thing('listed', { name: ' milk' })
    for (const row of [old, newer]) row.name = 'Milk'
    expect(ids(eachOnce([old, newer]))).toEqual(['newer'])
    expect(ids(eachOnce([newer, listed, old]))).toEqual(['listed'])
  })
  it('starts with the list, and then what was bought last', () => {
    const list = [
      bought('last week', lastWeek),
      thing('never bought', { purchased: true }),
      bought('today', now.toISOString()),
      thing('listed'),
      thing('  '),
    ]
    expect(ids(eachOnce(list))).toEqual([
      'listed',
      'today',
      'last week',
      'never bought',
    ])
  })
})
