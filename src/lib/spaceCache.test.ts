import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cacheKey } from './deviceCache'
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
  activity: [],
  invites: [],
  ready: true,
  online: true,
  versions: { people: '3:a', notes: '3:b' },
}
const row = {
  id: 'car',
  body: 'Book the car service',
  due_at: '2026-12-23T09:00:00.123000+00:00',
  done: false,
  created_by: 'sam',
}
const note = { ...row, id: 'key', body: 'Spare key', due_at: null }

describe('the version of the app before this one', () => {
  it('can open with what this one keeps, and loads its notes', () => {
    saveSpace('alex', data)
    expect(JSON.parse(stored[key])).toEqual({
      ...data,
      entries: [],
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
  it('says nothing of them once this one has started', () => {
    expect(remindersBefore('alex')).toBeNull()
    saveSpace('alex', data)
    expect(remindersBefore('alex')).toBeNull()
  })
})
