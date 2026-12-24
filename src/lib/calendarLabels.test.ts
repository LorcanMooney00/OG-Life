import { describe, expect, it } from 'vitest'
import { atAGlance, details } from './calendarLabels'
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
  it('starts with what is seen, so the rest can be read out after it', () => {
    const gym = newEvent({
      title: 'Gym',
      eventDate: '2026-12-22',
      eventTime: '18:30:00',
      endTime: '19:30:00',
      recurrence: 'weekly',
    })
    for (const who of ['Sam', false] as const) {
      expect(atAGlance(gym, who)).toMatch(/until/i)
      expect(atAGlance(gym, who)).not.toMatch(/every/i)
      expect(details(gym, who)).toBe(atAGlance(gym, who) + ' · every week')
    }
  })
})
