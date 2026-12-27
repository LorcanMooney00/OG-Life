import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShoppingItem } from '../../types'
import { newGoal, tick } from '../goals'
import type { Change } from '../outbox'
import { fakeStorage } from './fakeStorage'
import { createHeld, isHeldList } from './held'

const item = (id: string, name = id): ShoppingItem => ({
  id,
  name,
  quantity: '1',
  purchased: false,
  sortOrder: 1,
  createdAt: '2026-01-01T00:00:00Z',
})
const add = (...ids: string[]): Change => ({
  kind: 'shopping',
  prev: [],
  next: ids.map((id) => item(id)),
})

let device: ReturnType<typeof fakeStorage>
beforeEach(() => (device = fakeStorage()))
afterEach(() => vi.unstubAllGlobals())
const open = () => createHeld('guest-1', localStorage)

describe('the lists of a guest', () => {
  it('has every change at once, and after a new start', () => {
    const held = open()
    held.push(add('milk', 'bread'))
    held.push({
      kind: 'shopping',
      prev: [item('milk'), item('bread')],
      next: [item('milk', 'Oat milk')],
    })
    for (const now of [held, open()])
      expect(now.rows('shopping').map(({ name }) => name)).toEqual(['Oat milk'])
  })

  it('keeps each kind by itself, with all that belongs to it', () => {
    const held = open()
    const goal = newGoal({
      title: 'Run',
      kind: 'day',
      creator: 'guest-1',
      start: '2026-01-05',
    })
    held.push({ kind: 'goals', prev: [], next: [goal] })
    const done = tick(goal, '2026-01-05')
    held.push({ kind: 'goals', prev: [goal], next: [done] })
    held.push({ kind: 'tick', prev: [], next: [{ id: 'bin', title: 'Bins' }] })
    expect(held.rows('goals')).toEqual([done])
    expect(held.rows('tick')).toEqual([{ id: 'bin', title: 'Bins' }])
    expect(held.rows('calendar')).toEqual([])
  })

  it('has another version after a change, also after one in another tab', () => {
    const [here, there] = [open(), open()]
    const before = here.version('shopping')
    there.push(add('milk'))
    expect(here.version('shopping')).not.toBe(before)
    expect(here.version('goals')).toBe(before)
    here.push(add('bread'))
    expect(there.rows('shopping').map(({ id }) => id)).toEqual([
      'milk',
      'bread',
    ])
  })

  it('can be told from all else that is kept, as other windows look for them', () => {
    open().push(add('milk'))
    expect(Object.keys(device.rows).map(isHeldList)).toEqual([true])
    for (const key of ['og:outbox:alex:1', 'og:draft:guest-1:a', 'og:guest'])
      expect(isHeldList(key)).toBe(false)
  })

  it('takes from each window only what was changed there', () => {
    const [here, there] = [open(), open()]
    const goal = newGoal({
      title: 'Run',
      kind: 'day',
      creator: 'guest-1',
      start: '2026-01-05',
    })
    const push = (held: typeof here, was: typeof goal, is: typeof goal) =>
      held.push({ kind: 'goals', prev: [was], next: [is] })
    here.push({ kind: 'goals', prev: [], next: [goal] })
    const done = tick(goal, '2026-01-05')
    push(there, goal, done)
    // This one has not heard of the tick.
    const renamed = { ...goal, title: 'Run far', until: '2026-02-01' }
    push(here, goal, renamed)
    expect(there.rows('goals')).toEqual([
      { ...done, title: 'Run far', until: '2026-02-01' },
    ])
    // What it takes back is gone again, and the tick is still there.
    push(here, renamed, goal)
    expect(there.rows('goals')).toEqual([done])
  })

  it('never waits for anything to be sent', () => {
    const held = open()
    held.push(add('milk'))
    held.push({ kind: 'note', page: { id: 'a', name: 'A' } })
    expect(held.snapshot()).toMatchObject({ pending: 0, waiting: false })
    expect(Object.keys(device.rows)).toHaveLength(1)
  })

  it('says so when a change found no room', () => {
    const held = open()
    held.push(add('milk'))
    device.fillUp()
    const told = vi.fn()
    held.subscribe(told)
    held.push(add('bread'))
    expect(told).toHaveBeenCalledOnce()
    expect(held.snapshot().rejected).toBe('“bread”')
    expect(held.rows('shopping').map(({ id }) => id)).toEqual(['milk'])
    held.dismiss()
    expect(held.snapshot().rejected).toBeNull()
  })
})
