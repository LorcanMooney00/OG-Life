import { describe, expect, it } from 'vitest'
import { asOneText, asTitleAndNotes } from './reminderWords'

describe('an event that becomes a reminder on the slip', () => {
  const cake = { title: 'Collect the cake', notes: 'Order 4417\nPaid already' }
  const text = 'Collect the cake\nOrder 4417\nPaid already'

  it('takes its notes along, under its title', () => {
    expect(asOneText(cake)).toBe(text)
    expect(asOneText({ title: ' Ring Pat ', notes: '\n' })).toBe('Ring Pat')
    expect(asOneText({ title: '', notes: cake.notes })).toBe(cake.notes)
  })
  it('has them as notes again when it is an event after all', () => {
    expect(asTitleAndNotes(text)).toEqual(cake)
    expect(asTitleAndNotes('Ring Pat')).toEqual({
      title: 'Ring Pat',
      notes: '',
    })
  })
  it('keeps every word of a line that is too long for a title', () => {
    const long = 'Bring wine. '.repeat(50).trim()
    const { title, notes } = asTitleAndNotes(long + '\nAnd bread')
    expect(title).toHaveLength(500)
    expect(title + notes).toBe(long + '\nAnd bread')
  })
})
