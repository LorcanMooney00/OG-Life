import { useMemo, useState } from 'react'
import { useSpace, relativeTime } from '../lib/space'
import {
  addDays,
  formatNextWhen,
  formatShortDayLabel,
  toYmd,
} from '../lib/date'
import {
  collectOccurrencesInRange,
  findNextOccurrence,
} from '../lib/calendarOccurrences'
import type { CalendarEvent } from '../types'
import { Icon, Sheet } from './Design'
import { Pair, Portrait, Setup } from './Personalize'
import { EventSheet } from './EventSheet'
import { useAuth } from '../lib/auth'

type Plans = {
  today: Date
  events: CalendarEvent[]
  onAddEvent: (event: CalendarEvent) => void
}

function timeInMinutes(t: string) {
  const [hour, min] = t.split(':').map(Number)
  return hour * 60 + min
}
function evening(event: CalendarEvent) {
  if (!event.eventTime) return true
  const start = timeInMinutes(event.eventTime)
  const end = event.endTime ? timeInMinutes(event.endTime) : start + 60
  return start < 22 * 60 && end > 18 * 60
}

export function EveningPlanner({
  today,
  events,
  onAddEvent,
  close,
}: Plans & { close: () => void }) {
  const { me, partners } = useSpace()
  const people = [me, ...partners]
  const start = addDays(today, today.getHours() >= 18 ? 1 : 0)
  const rows = collectOccurrencesInRange(
    events,
    start,
    addDays(start, 13),
  ).filter((row) => evening(row.event))
  const [day, setDay] = useState<Date | null>(null)
  if (day)
    return (
      <EventSheet
        date={toYmd(day)}
        startTime="19:00"
        onClose={() => setDay(null)}
        onSave={(event) => {
          onAddEvent(event)
          close()
        }}
      />
    )
  return (
    <Sheet title="Free evenings" onClose={close}>
      <div className="sheet-heading">
        <h2>Free evenings</h2>
        <button className="text-action" onClick={close}>
          Close
        </button>
      </div>
      <p className="empty-line">
        Based on all-day plans and events between 18:00 and 22:00. Events
        without an end time count as one hour.
      </p>
      <div className="evenings">
        {Array.from({ length: 14 }, (_, index) => {
          const date = addDays(start, index)
          const plans = rows.filter((o) => o.ymd === toYmd(date))
          const names = people
            .filter((p) =>
              plans.some(
                (o) => !o.event.assignedTo || o.event.assignedTo === p.id,
              ),
            )
            .map((p) => (p.id === me.id ? 'You' : p.name))
          return (
            <button
              key={index}
              onClick={() => setDay(date)}
              aria-label={
                'Plan for ' +
                formatShortDayLabel(date) +
                (plans.length ? ', busy' : ', free')
              }
            >
              <b>{formatShortDayLabel(date)}</b>
              <span className={plans.length ? '' : 'available'}>
                {plans.length
                  ? partners.length
                    ? (names.join(' & ') || 'Partner') + ' busy'
                    : 'Busy'
                  : partners.length
                    ? 'Free together'
                    : 'Free'}
              </span>
              <Icon name="plus" size={17} />
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

export function SharedHero({
  today,
  events,
  openCalendar,
  ready,
}: {
  today: Date
  events: CalendarEvent[]
  openCalendar: (date: Date) => void
  ready: boolean
}) {
  const { me, partners, prefs, invites } = useSpace()
  const { user } = useAuth()
  const [setup, setSetup] = useState<number | null>(() =>
    user &&
    !prefs.onboarded &&
    Date.now() - Date.parse(user.created_at) < 86400000
      ? 0
      : null,
  )
  const linked = partners.length > 0
  const next = useMemo(
    () =>
      findNextOccurrence(
        linked ? events.filter((e) => !e.assignedTo) : events,
        today,
        180,
      ),
    [events, linked, today],
  )
  const when = next && formatNextWhen(next.date, next.event.eventTime, today)
  const days = next
    ? Math.round(
        (next.date.getTime() -
          new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate(),
          ).getTime()) /
          86400000,
      )
    : 0
  const countdown =
    days > 1 ? 'in ' + days + ' days' : next?.event.eventTime && when?.countdown
  const greeting =
    today.getHours() < 12
      ? 'Good morning'
      : today.getHours() < 18
        ? 'Good afternoon'
        : 'Good evening'
  const title =
    prefs.title.trim() ||
    (linked
      ? [me, ...partners].map((p) => p.name.split(' ')[0]).join(' & ')
      : greeting + ', ' + me.name.split(' ')[0])
  const photo = prefs.wallpaper.startsWith('data:image/jpeg;')
    ? prefs.wallpaper
    : prefs.wallpaper
      ? '/coast.webp'
      : null
  return (
    <>
      <section
        className="home-hero shared-hero"
        style={photo ? { backgroundImage: 'url(' + photo + ')' } : undefined}
        data-scene={
          !photo ? 'mist' : prefs.wallpaper === 'dusk' ? 'dusk' : 'photo'
        }
      >
        <div className="hero-people">
          <button className="people-link" onClick={() => setSetup(1)}>
            <Pair />
            {linked
              ? 'Our space'
              : invites.length
                ? 'Invitations'
                : 'Invite a partner'}
            <Icon name="next" size={15} />
          </button>
          <button
            className="hero-edit"
            aria-label="Personalise Home"
            onClick={() => setSetup(2)}
          >
            <Icon name="sliders" size={19} />
          </button>
        </div>
        <div className="hero-main">
          <div className="hero-title">
            <p>
              {today.toLocaleDateString(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            <h1>{title}</h1>
          </div>
          {ready &&
            (next && when ? (
              <button
                className="hero-next"
                onClick={() => openCalendar(next.date)}
              >
                <span className="hero-next-label">
                  <Icon name="heart" size={15} />
                  {partners.length ? 'Next together' : 'Next up'}
                  <Icon name="next" size={16} />
                </span>
                <b>{next.event.title}</b>
                <span>
                  {when.when}
                  {countdown && ' · ' + countdown}
                </span>
              </button>
            ) : (
              <button className="hero-next" onClick={() => openCalendar(today)}>
                <span className="hero-next-label">
                  <Icon name="calendar" size={16} />
                  {linked ? 'Shared calendar' : 'Your calendar'}
                  <Icon name="next" size={16} />
                </span>
                <b>{linked ? 'Plan something together' : 'Plan your week'}</b>
                <span>Find a date in your calendar</span>
              </button>
            ))}
        </div>
      </section>
      {invites.some((i) => i.incoming) && (
        <button className="invite-banner" onClick={() => setSetup(1)}>
          <Icon name="mail" />
          You have a partner invitation
          <Icon name="next" />
        </button>
      )}
      {setup !== null && (
        <Setup initial={setup} onClose={() => setSetup(null)} />
      )}
    </>
  )
}

export function ActivityFeed({ today }: { today: Date }) {
  const { me, partners, activity } = useSpace()
  const [all, setAll] = useState(false)
  if (!activity.length) return null
  return (
    <section className="panel home-card activity">
      <h2>Recent activity</h2>
      {activity.slice(0, all ? 30 : 3).map((row) => {
        const person = [me, ...partners].find((p) => p.id === row.actor)
        return (
          <div key={row.id} className="activity-row">
            {person && <Portrait person={person} />}
            <span>
              <b>{person?.id === me.id ? 'You' : person?.name || 'Partner'}</b>{' '}
              {row.action} {row.subject}
            </span>
            <small>{relativeTime(row.created_at, today)}</small>
          </div>
        )
      })}
      {activity.length > 3 && (
        <button
          className="text-action card-action"
          onClick={() => setAll(!all)}
        >
          {all ? 'Show less' : 'View all activity'}
        </button>
      )}
    </section>
  )
}
