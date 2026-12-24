import { afterEach, expect, it, vi } from 'vitest'
import { dateFormat } from './date'

afterEach(() => void vi.unstubAllEnvs())

it('names the right day after a phone has changed time zone', () => {
  vi.stubEnv('TZ', 'Europe/Dublin')
  const christmas = () => new Date(2026, 11, 25)
  const nameOf = dateFormat({ weekday: 'long', month: 'long' })
  const atHome = nameOf(christmas())
  for (const zone of ['Europe/Madrid', 'America/New_York', 'Asia/Tokyo']) {
    vi.stubEnv('TZ', zone)
    expect(nameOf(christmas())).toBe(atHome)
  }
})
