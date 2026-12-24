import { describe, expect, it } from 'vitest'
import {
  mergeReminder,
  removeReminder,
  saveReminder,
  tickReminder,
} from './reminderList'
import type { Reminder } from './reminders'

const now = new Date('2026-12-24T12:00:00Z')
const vet: Reminder = {
  id: 'vet',
  title: 'Ring the vet',
  due: '2026-12-26T16:50:00.000Z',
  done: false,
}
const car: Reminder = { ...vet, id: 'car', title: 'Book the car service' }

describe('a form that was open for a while', () => {
  it('keeps what the other person changed, and takes what this one did', () => {
    const theirs = { ...vet, title: 'Ring the vet about Biscuit', done: true }
    const moved = { ...vet, due: '2026-12-20T09:00:00.000Z' }
    expect(mergeReminder(theirs, vet, moved, now)).toEqual({
      ...theirs,
      due: moved.due,
    })
    expect(
      mergeReminder({ ...vet, due: moved.due }, vet, car, now),
    ).toMatchObject({ title: car.title, due: moved.due })
  })
  it('takes the tick away with a time that still gives an alert, and only then', () => {
    const done = { ...vet, done: true }
    const at = (due: string) => mergeReminder(done, done, { ...done, due }, now)
    expect(at('2026-12-28T09:00:00.000Z').done).toBe(false)
    expect(at('2026-12-24T11:50:00.000Z').done).toBe(false)
    expect(at('2026-12-23T09:00:00.000Z').done).toBe(true)
    expect(mergeReminder(done, done, { ...done, title: 'Vet' }, now).done).toBe(
      true,
    )
  })
})

describe('the list', () => {
  function list(all: Reminder[]) {
    const changes: [Reminder[], string?][] = []
    return {
      all,
      changes,
      onChange: (...change: [Reminder[], string?]) => void changes.push(change),
    }
  }

  it('is ticked and unticked one at a time', () => {
    const reminders = list([vet, car])
    tickReminder(reminders, car)
    tickReminder(reminders, { ...vet, done: true })
    expect(reminders.changes).toEqual([
      [[vet, { ...car, done: true }]],
      [[vet, car]],
    ])
  })
  it('offers Undo by name once one is deleted', () => {
    const reminders = list([vet, car])
    removeReminder(reminders, { ...vet, title: 'Ring the vet\n087 123' })
    expect(reminders.changes).toEqual([[[car], 'Ring the vet']])
  })
  it('gets one back that was deleted while its form was open', () => {
    const reminders = list([car])
    saveReminder(reminders, vet, { ...vet, title: 'Ring Pat' })
    expect(reminders.changes).toEqual([[[car, { ...vet, title: 'Ring Pat' }]]])
  })
})
