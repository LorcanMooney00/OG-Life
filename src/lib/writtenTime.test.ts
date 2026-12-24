import { describe, expect, it } from 'vitest'
import { formatClockTime } from './date'
import { readTime, timeIn } from './writtenTime'

const read = (words: string) => {
  const { title, eventTime, endTime } = readTime(words)
  return [title, eventTime, endTime]
}

describe('a time among the words', () => {
  it.each([
    ['Dentist 15:30', 'Dentist', '15:30'],
    ['15:30 Dentist', 'Dentist', '15:30'],
    ['15:30 - Dentist', 'Dentist', '15:30'],
    ['Dentist, 15:30', 'Dentist', '15:30'],
    ['Dentist (15:30)', 'Dentist', '15:30'],
    ['Eye test 13:15, Sam', 'Eye test, Sam', '13:15'],
    ['Dentist 3pm', 'Dentist', '15:00'],
    ['Dentist at 3 PM', 'Dentist', '15:00'],
    ['Dentist 3.30 p.m.', 'Dentist', '15:30'],
    ['Lunch 12pm', 'Lunch', '12:00'],
    ['Fireworks 12am', 'Fireworks', '00:00'],
    ['Dinner at 19:00 with Tom', 'Dinner with Tom', '19:00'],
    ['Table for 4 at 7:30pm', 'Table for 4', '19:30'],
    ['Train 9:15 to Cork', 'Train to Cork', '09:15'],
    ['Room 4 - 3pm', 'Room 4', '15:00'],
    ['Party 19:00 (🎂)', 'Party (🎂)', '19:00'],
    ['Кино 19:00 (Аня)', 'Кино (Аня)', '19:00'],
  ])('%s', (words, title, time) => {
    expect(read(words)).toEqual([title, time, null])
  })

  it('takes 3:30 to be in the afternoon, unless it says otherwise', () => {
    expect(readTime('Dentist 3:30').eventTime).toBe('15:30')
    expect(readTime('Flight 05:45').eventTime).toBe('05:45')
    expect(readTime('Flight 5:45am').eventTime).toBe('05:45')
    expect(readTime('Bins out 7:30').eventTime).toBe('07:30')
  })

  it.each([
    ['Football 11:00-12:30', 'Football', '11:00', '12:30'],
    ['Football 11:00 – 12:30', 'Football', '11:00', '12:30'],
    ['Dinner 7-9pm', 'Dinner', '19:00', '21:00'],
    ['Dinner 7pm-9pm', 'Dinner', '19:00', '21:00'],
    ['Market 11-1pm', 'Market', '11:00', '13:00'],
    ['Market 10-11:30', 'Market', '10:00', '11:30'],
    ['Course from 9 to 5pm in Cork', 'Course in Cork', '09:00', '17:00'],
    ['Film 20:45 until 22:30', 'Film', '20:45', '22:30'],
    ['Walk 10:30-1:00', 'Walk', '10:30', '13:00'],
    ['Supper 19:00-21', 'Supper', '19:00', '21:00'],
    ['Supper 19:00-9', 'Supper', '19:00', '21:00'],
    ['Supper 19.00-21.00', 'Supper', '19:00', '21:00'],
    ['Match 7pm-9', 'Match', '19:00', '21:00'],
    ['Film 8.30pm - 10.45', 'Film', '20:30', '22:45'],
    ['Walk 11am-1', 'Walk', '11:00', '13:00'],
    ['Walk 10am-12, Sam', 'Walk, Sam', '10:00', '12:00'],
    ['Swim 9:30 to 10', 'Swim', '09:30', '10:00'],
    ['Lunch 12:30 until 2 with Tom', 'Lunch with Tom', '12:30', '14:00'],
  ])('%s', (words, title, from, until) => {
    expect(read(words)).toEqual([title, from, until])
  })

  it.each([
    ['Party 22:00-01:00', '22:00'],
    ['Party 10pm to 1am', '22:00'],
    ['Party 22:00-1', '22:00'],
    ['Party 10pm-12', '22:00'],
    ['Cinema 19:00 - 4 tickets', '19:00'],
    ['Lunch 12:30 - 4 people', '12:30'],
    ['Bus 9:15 to 10 Main Street', '09:15'],
  ])('keeps what comes after the time in "%s"', (words, time) => {
    expect(read(words)).toEqual([words, time, null])
  })

  it('says what it made of the words', () => {
    const time = (at: string) => formatClockTime(at)
    expect(timeIn('Dentist')).toBe('')
    expect(timeIn('Dentist 3:30')).toBe('at ' + time('15:30'))
    expect(timeIn('Dinner 7-9pm')).toBe(time('19:00') + '–' + time('21:00'))
    expect(timeIn('Bins out 7:30')).toMatch(/7:30.am$/i)
  })

  it.each([
    'Buy 2 tickets',
    'Buy 3 amps',
    'Dinner at 7',
    'Run 5k',
    'Pay back 15.30',
    'Wash at 30-40',
    'Course 9-5',
    'Read pages 10 to 12',
    'Bus 46A',
    'Alarm 25:00',
    '15:30',
  ])('leaves "%s" as it is', (words) => {
    expect(read(words)).toEqual([words, null, null])
  })
})
