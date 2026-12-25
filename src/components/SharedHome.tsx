import { useState } from 'react'
import { useSpace, relativeTime } from '../lib/space'
import { addDays, formatShortDayLabel, toYmd } from '../lib/date'
import { collectOccurrencesInRange } from '../lib/calendarOccurrences'
import type { CalendarEvent } from '../types'
import { Flag } from './board/Flag'
import { Icon, Sheet, SheetClose } from './Design'
import { Portrait, Setup } from './Personalize'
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
        <SheetClose>Close</SheetClose>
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

export function OverviewSetup() {
  const { prefs, invites } = useSpace()
  const { user } = useAuth()
  const [setup, setSetup] = useState<number | null>(() =>
    user &&
    !prefs.onboarded &&
    Date.now() - Date.parse(user.created_at) < 86400000
      ? 0
      : null,
  )
  return (
    <>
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
      <Flag to="left">Activity</Flag>
      <h2>
        <span className="underlined">Recent activity</span>
      </h2>
      {activity.slice(0, all ? 30 : 3).map((row) => {
        const person = [me, ...partners].find((p) => p.id === row.actor)
        return (
          <div
            key={row.id}
            className="activity-row"
            data-mine={person?.id === me.id || undefined}
          >
            {person && <Portrait person={person} />}
            <span>
              <b>{person?.id === me.id ? 'You' : person?.name || 'Partner'}</b>{' '}
              {/* It is circled again. A mistake that was put back says the same. */}
              {row.action === 'put back' ? 'added' : row.action} {row.subject}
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
