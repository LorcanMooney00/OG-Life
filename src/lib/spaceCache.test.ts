import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cacheKey } from './deviceCache'
import { defaults, localPrefs } from './space'
import { remindersBefore, savedSpace, saveSpace } from './spaceCache'

let stored: Record<string, string>
beforeEach(() => {
  stored = {}
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored[key] ?? null,
    setItem: (key: string, value: string) => void (stored[key] = value),
  })
})
const key = cacheKey('alex', 'space')

const data = {
  partners: [{ id: 'sam', name: 'Sam', stone: 'ruby' as const }],
  stone: 'emerald' as const,
  invites: [],
  ready: true,
  online: true,
  versions: { people: '3:a', notes: '3:b', activity: '3:c' },
}
const row = {
  id: 'car',
  body: 'Book the car service',
  due_at: '2026-12-23T09:00:00.123000+00:00',
  done: false,
  created_by: 'sam',
}
const note = { ...row, id: 'key', body: 'Spare key', due_at: null }

describe('an earlier version of the app', () => {
  it('can open with what this one keeps, and loads its other lists', () => {
    saveSpace('alex', data)
    expect(JSON.parse(stored[key])).toEqual({
      ...data,
      entries: [],
      activity: [],
      versions: { people: '3:a' },
    })
  })
  it('leaves its reminders, for a first start without a signal', () => {
    stored[key] = JSON.stringify({ ...data, entries: [note, row] })
    expect(remindersBefore('alex')).toEqual({
      rows: [
        {
          id: 'car',
          title: 'Book the car service',
          due: '2026-12-23T09:00:00.123Z',
          done: false,
        },
      ],
    })
    expect(savedSpace('alex')).toEqual(data)
  })
  it('leaves its activity, which goes and takes nothing else along', () => {
    const activity = [{ id: 'milk', actor: 'sam', action: 'added' }]
    stored[key] = JSON.stringify({ ...data, activity })
    expect(savedSpace('alex')).toEqual(data)
    const mine = { title: 'Our place', paper: 'plain' }
    stored['og:home:alex'] = JSON.stringify({ ...mine, showActivity: false })
    expect(localPrefs('alex')).toMatchObject({ ...defaults, ...mine })
  })
  it('says nothing of its reminders once this one has started', () => {
    expect(remindersBefore('alex')).toBeNull()
    saveSpace('alex', data)
    expect(remindersBefore('alex')).toBeNull()
  })
})
