import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../types'
import { byDay, countOf, nameOn, thingOn } from './byDay'
import { parseYmd } from './date'
import { newEvent } from './newEvent'
import { dueAt, inDays, newReminder } from './reminders'

const today = '2026-12-24'
const plan = (title: string, eventTime: string | null = null) =>
  newEvent({ title, eventDate: today, eventTime } as CalendarEvent)
const remind = (title: string, day: string, time: string) =>
  newReminder(title, dueAt(day, time))
const day = (
  events: CalendarEvent[],
  reminders: ReturnType<typeof remind>[],
  first: string[] = [],
) =>
  byDay(
    events,
    inDays(reminders, today, [], first),
    parseYmd(today),
    parseYmd(today),
  ).get(today) ?? []

describe('what is on a day', () => {
  it('goes by its time, after what has none', () => {
    const things = day(
      [plan('Film', '20:00'), plan('Dentist', '09:30:00'), plan('Bin day')],
      [remind('Vet', today, '16:50'), remind('Post', today, '09:15')],
    )
    expect(things.map((on) => thingOn(on).title)).toEqual([
      'Bin day',
      'Post',
      'Dentist',
      'Vet',
      'Film',
    ])
  })
  it('starts with what is overdue, the oldest of it first', () => {
    const car = remind('Car', '2026-12-23', '18:00')
    const books = remind('Books', '2026-12-20', '19:00')
    const things = day([plan('Bin day')], [car, books], [car.id, books.id])
    expect(things.map((on) => thingOn(on).title)).toEqual([
      'Books',
      'Car',
      'Bin day',
    ])
  })
  it('leaves out reminders before and after the days that are asked for', () => {
    expect(
      day(
        [],
        [
          remind('Car', '2026-12-23', '23:59'),
          remind('Vet', '2026-12-25', '00:00'),
        ],
      ),
    ).toEqual([])
  })
})

it('calls a reminder by its first line', () => {
  const things = day(
    [plan('Film')],
    [remind('Cake\nOrder 4417', today, '17:00')],
  )
  expect(things.map(nameOn)).toEqual(['Film', 'Cake'])
})

it.each([
  [0, 0, 'No events'],
  [1, 0, '1 event'],
  [3, 0, '3 events'],
  [0, 2, '2 reminders'],
  [2, 1, '2 events, 1 reminder'],
])('says what %i events and %i reminders are', (events, reminders, words) => {
  const things = day(
    Array.from({ length: events }, () => plan('Dentist')),
    Array.from({ length: reminders }, () => remind('Car', today, '09:00')),
  )
  expect(countOf(things).replaceAll('\u00a0', ' ')).toBe(words)
})
