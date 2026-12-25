import { addDays, toYmd } from '../../src/lib/date'
import { mondayOf } from '../../src/lib/calendarGrid'

// Two people nobody knows, and a busy week of theirs.

export type Row = Record<string, unknown> & { id?: string }
export type Tables = Record<string, Row[]>

export const me = '11111111-1111-4111-8111-111111111111'
const sam = '22222222-2222-4222-8222-222222222222'

const now = new Date()
const HOUR = 3_600_000
const ago = (hours: number) => new Date(+now - hours * HOUR).toISOString()
const day = (n: number) => toYmd(addDays(now, n))
const monday = toYmd(mondayOf(now))
const at = (n: number, hour: number) => {
  const time = addDays(now, n)
  time.setHours(hour, 0, 0, 0)
  return time.toISOString()
}

let count = 0
const id = () => `00000000-0000-4000-8000-${String(++count).padStart(12, '0')}`

const event = (
  title: string,
  event_date: string,
  event_time: string | null = null,
  more: Row = {},
): Row => ({
  ...{ id: id(), created_by: me, title, notes: '', event_date, event_time },
  ...{ end_time: null, assigned_to: null, recurrence: 'none' },
  ...{ recurrence_end_date: null, is_anniversary: false, for_week: false },
  ...{ created_at: ago(90), ...more },
})
const forWeek = (title: string, more: Row = {}) =>
  event(title, monday, null, { for_week: true, ...more })
const goal = (title: string, more: Row = {}): Row => ({
  ...{ id: id(), created_by: me, title, shared: true, kind: 'day' },
  ...{ starts_on: day(-14), repeat: 'daily', ends_on: null },
  ...{ alert_minutes: null, position: count, ...more },
})
const item = (item_name: string, quantity = '1', bought = false): Row => ({
  ...{ id: id(), created_by: me, item_name, quantity, purchased: bought },
  ...{ sort_order: count, aisle: null, bought_at: bought ? ago(0) : null },
  ...{ created_at: ago(50), updated_at: ago(50) },
})
const entry = (
  body: string,
  by: string,
  hours: number,
  more: Row = {},
): Row => ({
  ...{ id: id(), created_by: by, body, due_at: null, done: false },
  ...{ created_at: ago(hours), push_queued_for: null, front: false },
  ...{ signed: { [by]: ago(hours) }, version: 1, ...more },
})
const person = (id: string, username: string, stone: string): Row => ({
  ...{ id, email: username.toLowerCase() + '@example.com', username, stone },
  ...{ avatar_data: null, updated_at: ago(900) },
})

export function sample(): Tables {
  const goals = [
    goal('Make the bed'),
    goal('Walk for half an hour'),
    goal('Read ten pages', { shared: false }),
    goal('Hoover the whole house', {
      kind: 'week',
      starts_on: monday,
      repeat: 'weekly',
    }),
    goal('Cook something new', {
      kind: 'week',
      starts_on: monday,
      repeat: 'weekly',
    }),
  ]
  const checks = goals.slice(0, 2).flatMap(({ id }, i) =>
    [1, 2, 3, ...(i ? [] : [0])].map((n) => ({
      ...{ goal_id: id, occurrence: day(-n), skipped: false },
      ...{ together: false, checked_by: n % 2 ? sam : me },
      checked_at: ago(24 * n),
    })),
  )
  return {
    user_profiles: [person(me, 'Robin', 'emerald'), person(sam, 'Sam', 'ruby')],
    partner_links: [
      { user_id: me, partner_id: sam },
      { user_id: sam, partner_id: me },
    ],
    calendar_events: [
      event('Bin day', day(0), null, { recurrence: 'weekly' }),
      event('Dentist', day(0), '09:30', { assigned_to: me }),
      event('Dinner with Priya', day(0), '19:00', { end_time: '21:00' }),
      event('Yoga', day(1), '18:30', { assigned_to: sam }),
      event('Call the bank', day(2), '11:00'),
      event('Film night', day(2), '20:00'),
      event('Lunch at Mam’s', day(3), '13:00'),
      event('Train to Cork', day(5), '10:05'),
      event('Our anniversary', '2019' + day(4).slice(4), null, {
        ...{ recurrence: 'yearly', is_anniversary: true },
      }),
      forWeek('Post the parcel'),
      forWeek('Hang the hallway picture'),
      forWeek('Water the plants', { recurrence: 'weekly' }),
    ],
    event_checks: [],
    goals,
    goal_checks: checks,
    shopping_items: [
      item('Milk', '2'),
      item('Sourdough bread'),
      item('Cherry tomatoes'),
      item('Olive oil'),
      item('Coffee', '1', true),
    ],
    shared_entries: [
      entry('Boiler man\nPat comes on Thursdays.', me, 120, { front: true }),
      entry('Packing for Cork\n☑ Phone chargers\n☐ Walking boots', sam, 2),
      entry('Films to watch\n☐ The Holdovers\n☐ Aftersun', sam, 48),
      entry('Book the car service', me, 72, { due_at: at(-1, 9) }),
      entry('Ring the vet', me, 72, { due_at: at(2, 17) }),
    ],
    torn_pages: [],
    alert_settings: [],
    space_activity: [
      {
        ...{ id: id(), actor: sam, action: 'added' },
        subject: 'Yoga',
        created_at: ago(1),
      },
      {
        ...{ id: id(), actor: me, action: 'checked off' },
        subject: 'Coffee',
        created_at: ago(2),
      },
    ],
  }
}
