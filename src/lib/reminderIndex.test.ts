import { expect, it } from 'vitest'
import { reminderIndex } from './reminderIndex'

const today = new Date(2026, 11, 24)
const due = (day: number) => new Date(2026, 11, day, 9).toISOString()

it('lists what is still to do first, then the last that was done', () => {
  const reminders = [
    { id: 'a', title: 'Bins out', due: due(20), done: true },
    { id: 'b', title: 'Ring the vet', due: due(28), done: false },
    { id: 'c', title: 'Pay the plumber', due: due(22), done: true },
    { id: 'd', title: 'Book the car', due: due(26), done: false },
  ]
  expect(reminderIndex(reminders, today).map(({ title }) => title)).toEqual([
    'Book the car',
    'Ring the vet',
    'Pay the plumber',
    'Bins out',
  ])
})

it('calls one by its first line, and is found by all of its words', () => {
  const title = 'Collect the cake\nOrder 4417'
  const reminders = [{ id: 'a', title, due: due(26), done: false }]
  expect(reminderIndex(reminders, today)).toMatchObject([
    { title: 'Collect the cake', all: title },
  ])
})
