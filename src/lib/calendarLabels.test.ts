import { describe, expect, it } from 'vitest'
import { details } from './calendarLabels'
import { newEvent } from './newEvent'

describe('the note beside a plan', () => {
  it('says nothing about an ordinary shared one', () => {
    const lunch = newEvent({ title: 'Lunch', eventDate: '2026-12-24' })
    expect(details(lunch, false)).toBe('')
  })
  it('says how often, and who for if it is for one person', () => {
    const hoover = newEvent({
      title: 'Hoover',
      eventDate: '2026-12-21',
      forWeek: true,
      recurrence: 'weekly',
    })
    expect(details(hoover, false)).toBe('Every week')
    expect(details(hoover, 'Sam')).toBe('Sam · every week')
  })
})
