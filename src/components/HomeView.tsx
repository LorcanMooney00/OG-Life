import { EventCheck } from './EventCheck'
import { Link } from 'react-router-dom'
import { useMemo, useState, type ReactNode } from 'react'
import { useSpace, attendee } from '../lib/space'
import { OverviewSetup, EveningPlanner, ActivityFeed } from './SharedHome'
import { EntryBoard, type Action } from './QuickAdd'
import { Icon, WeekStrip } from './Design'
import { ShoppingEditSheet } from './shopping/ShoppingEditSheet'
import {
  addDays,
  anniversaryCountdownLabel,
  formatClockTime,
  toYmd,
} from '../lib/date'
import { mondayOf } from '../lib/calendarGrid'
import {
  collectOccurrencesInRange,
  findUpcomingAnniversaries,
  type EventOccurrence,
} from '../lib/calendarOccurrences'
import type { CalendarEvent, ShoppingItem } from '../types'

type Props = {
  today: Date
  create: (a: Action) => void
  events: CalendarEvent[]
  calendarReady: boolean
  agendaFailed: boolean
  items: ShoppingItem[]
  shoppingReady: boolean
  inStore: boolean
  onAddEvent: (event: CalendarEvent) => void
  onShoppingChange: (items: ShoppingItem[]) => void
  openCalendar: (date: Date, view?: string) => void
  openShopping: () => void
}

// One pull of the pen under the date, then a lighter flick back.
function Flourish() {
  return (
    <svg className="date-flourish" viewBox="0 0 300 24" aria-hidden="true">
      <path d="M2.13 9.95Q3.44 9.66 4.23 9.46Q5.02 9.25 6.37 9.01Q7.72 8.78 10.09 8.57Q12.46 8.35 16.21 8.18Q19.96 8 24.92 7.82Q29.87 7.64 35.64 7.48Q41.4 7.32 47.58 7.2Q53.77 7.08 60.06 7.05Q66.36 7.01 73.04 7.08Q79.72 7.14 86.79 7.27Q93.86 7.4 101.24 7.55Q108.61 7.7 116.23 7.81Q123.86 7.93 132 8.03Q140.15 8.12 148.63 8.18Q157.12 8.23 165.56 8.21Q174.01 8.19 182.01 8.09Q190.02 7.98 197.67 7.77Q205.33 7.55 212.81 7.26Q220.29 6.97 227.34 6.65Q234.39 6.33 240.76 6.05Q247.13 5.76 252.72 5.53Q258.31 5.3 263.32 5.07Q268.34 4.84 272.67 4.63Q277.01 4.43 280.56 4.29Q284.11 4.15 286.74 4.12Q289.36 4.09 290.92 4.16Q292.47 4.23 293.22 4.36Q293.97 4.49 294.25 4.64Q294.54 4.8 294.67 4.83Q294.79 4.86 294.76 4.85Q294.72 4.83 294.38 5.18Q294.04 5.53 293.55 5.93Q293.06 6.33 292.73 6.63L292.4 6.92L293.6 8.28Q294.24 7.72 294.76 7.28Q295.28 6.85 295.77 6.3Q296.27 5.75 296.37 4.99Q296.48 4.22 295.99 3.75Q295.51 3.27 294.97 3.02Q294.44 2.77 293.53 2.62Q292.63 2.47 291 2.4Q289.38 2.33 286.73 2.33Q284.07 2.33 280.51 2.43Q276.94 2.53 272.59 2.7Q268.25 2.87 263.24 3.07Q258.23 3.27 252.64 3.46Q247.04 3.65 240.67 3.87Q234.3 4.1 227.25 4.34Q220.2 4.58 212.73 4.79Q205.26 4.99 197.62 5.11Q189.98 5.22 181.99 5.21Q174 5.2 165.57 5.12Q157.14 5.03 148.66 4.94Q140.18 4.85 132.03 4.79Q123.89 4.73 116.27 4.69Q108.66 4.64 101.28 4.54Q93.91 4.43 86.83 4.32Q79.76 4.21 73.06 4.17Q66.36 4.13 60.03 4.22Q53.71 4.31 47.51 4.53Q41.32 4.76 35.54 5.08Q29.77 5.39 24.81 5.73Q19.85 6.07 16.08 6.38Q12.32 6.69 9.91 7.01Q7.51 7.34 6.11 7.68Q4.71 8.02 3.91 8.32Q3.12 8.62 2.5 8.84L1.87 9.05Z" />
      <path d="M292.57 6.77Q291.44 7.35 290.7 7.74Q289.96 8.14 288.53 8.56Q287.11 8.98 284.45 9.36Q281.8 9.74 277.84 10.04Q273.88 10.35 269.02 10.59Q264.17 10.84 258.85 11.07Q253.54 11.3 247.95 11.57Q242.37 11.83 236.16 12.11Q229.96 12.38 223.56 12.64Q217.16 12.91 211.05 13.17Q204.94 13.44 199.12 13.78Q193.31 14.11 187.63 14.52Q181.95 14.92 176.65 15.34Q171.34 15.76 166.64 16.18Q161.93 16.59 157.73 17.03Q153.53 17.47 149.82 17.9Q146.11 18.33 142.95 18.72Q139.79 19.11 137.24 19.45Q134.69 19.79 132.75 20.13Q130.81 20.47 129.39 20.76Q127.97 21.06 126.97 21.26L125.98 21.46L126.02 21.74Q128.04 21.46 129.47 21.27Q130.9 21.08 132.85 20.84Q134.8 20.61 137.35 20.35Q139.9 20.08 143.06 19.79Q146.23 19.5 149.94 19.19Q153.66 18.89 157.86 18.59Q162.07 18.29 166.78 17.98Q171.48 17.68 176.79 17.36Q182.09 17.05 187.77 16.73Q193.45 16.42 199.25 16.09Q205.06 15.76 211.16 15.44Q217.26 15.13 223.66 14.86Q230.05 14.6 236.26 14.35Q242.47 14.1 248.06 13.81Q253.66 13.52 258.97 13.18Q264.28 12.84 269.14 12.5Q274 12.16 277.99 11.83Q281.98 11.51 284.72 11.15Q287.45 10.8 289.03 10.34Q290.61 9.88 291.46 9.45Q292.3 9.01 292.86 8.72L293.43 8.43Z" />
    </svg>
  )
}

function Chapter({
  title,
  meta,
  open,
}: {
  title: string
  meta: string
  open: () => void
}) {
  return (
    <h2>
      <button className="chapter" onClick={open}>
        <span className="underlined">{title}</span>
        <small>{meta}</small>
        <Icon name="next" size={16} />
      </button>
    </h2>
  )
}

/** A plan's name, kept to two lines, with its note alongside or underneath. */
function PlanText({ note, children }: { note: ReactNode; children: string }) {
  return (
    <span className="plan-text">
      <span className="plan-clamp">
        <span className="plan-name">{children}</span>
      </span>
      {note && <small>{note}</small>}
    </span>
  )
}

export function HomeView({
  today,
  create,
  events,
  calendarReady,
  agendaFailed,
  items,
  shoppingReady,
  inStore,
  onAddEvent,
  onShoppingChange,
  openCalendar,
  openShopping,
}: Props) {
  const space = useSpace()
  const [planning, setPlanning] = useState(false)
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null)
  const end = addDays(mondayOf(today), 6)
  const [expanded, setExpanded] = useState(false)
  const key = toYmd(today)
  const { occurrences, celebrations } = useMemo(
    () => ({
      occurrences: collectOccurrencesInRange(
        events,
        mondayOf(today),
        addDays(today, 14),
      ),
      celebrations: findUpcomingAnniversaries(events, today, 7),
    }),
    [today, events],
  )
  const counts = new Map<string, number>()
  for (const { ymd } of occurrences) counts.set(ymd, (counts.get(ymd) ?? 0) + 1)
  const day = occurrences.filter((o) => o.ymd === key)
  const week = occurrences.filter((o) => o.ymd > key && o.ymd <= toYmd(end))
  const remaining = items.filter((item) => !item.purchased)
  const photo = space.prefs.wallpaper
  const artwork = photo.startsWith('data:image/jpeg;')
    ? photo
    : photo === 'mist'
      ? '/moonrise.webp'
      : '/coast.webp'
  const date = today.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
  })
  const title = today.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
  function entry(o: EventOccurrence, withDay = false) {
    return (
      <EventCheck key={o.ymd + o.event.id} event={o.event} ymd={o.ymd}>
        <button
          className="writing-line plan-line"
          onClick={() => openCalendar(o.date)}
        >
          <small>
            {withDay
              ? o.date.toLocaleDateString(undefined, { weekday: 'short' })
              : (formatClockTime(o.event.eventTime) ?? 'All day')}
          </small>
          <PlanText
            note={
              withDay
                ? (formatClockTime(o.event.eventTime) ?? 'All day')
                : space.partners.length > 0 && attendee(o.event, space)
            }
          >
            {o.event.title}
          </PlanText>
        </button>
      </EventCheck>
    )
  }
  return (
    <div className="overview">
      <OverviewSetup />
      {planning && (
        <EveningPlanner
          today={today}
          events={events}
          close={() => setPlanning(false)}
          onAddEvent={onAddEvent}
        />
      )}
      <div
        className="date-entry"
        data-wallpaper={
          photo ? (photo === 'dusk' ? 'dusk' : 'photo') : undefined
        }
      >
        <h1>
          {title
            .split(date)
            .flatMap((words, i) =>
              i ? [<span key={i}>{date}</span>, words] : words,
            )}
          <Flourish />
        </h1>
        {photo && (
          <span
            className="photo-print"
            aria-hidden="true"
            style={{ backgroundImage: 'url(' + artwork + ')' }}
          />
        )}
      </div>
      <WeekStrip
        date={today}
        counts={counts}
        onSelect={(date) => openCalendar(date)}
      />
      <section>
        <Chapter
          title="Today"
          meta={
            !calendarReady
              ? ''
              : day.length
                ? day.length + (day.length === 1 ? ' event' : ' events')
                : 'No events'
          }
          open={() => openCalendar(today)}
        />
        {!calendarReady ? (
          <p className="writing-line">
            {agendaFailed
              ? 'Your agenda couldn’t be loaded.'
              : 'Loading events…'}
          </p>
        ) : (
          <div className="daily-lines">
            {day.slice(0, 4).map((o) => entry(o))}
            {day.length > 4 && (
              <button className="ink-link" onClick={() => openCalendar(today)}>
                See all {day.length} events
              </button>
            )}
          </div>
        )}
      </section>
      {calendarReady && (
        <section className="week-ahead">
          <div className="week-heading">
            <h2>
              <button
                className="chapter"
                onClick={() => openCalendar(today, 'Week')}
              >
                <span className="underlined">This week</span>{' '}
                <Icon name="next" size={16} />
              </button>
            </h2>
            <button className="ink-link" onClick={() => setPlanning(true)}>
              Find free evenings
            </button>
          </div>
          {week.slice(0, 3).map((o) => entry(o, true))}
          {!week.length && (
            <p className="writing-line quiet-line">
              Nothing else planned this week.
            </p>
          )}
          {week.length > 3 && (
            <button
              className="ink-link"
              onClick={() => openCalendar(today, 'Week')}
            >
              See {week.length - 3} more this week
            </button>
          )}
        </section>
      )}
      {celebrations.length > 0 && (
        <section>
          <h2>
            <span className="underlined">Celebrations</span>
          </h2>
          {celebrations.map(({ occurrence, daysUntil, yearsSince }) => (
            <button
              key={occurrence.event.id + occurrence.ymd}
              className="writing-line"
              onClick={() => openCalendar(occurrence.date)}
            >
              <PlanText
                note={
                  <>
                    {anniversaryCountdownLabel(daysUntil)}
                    {yearsSince > 0
                      ? ' · ' +
                        yearsSince +
                        (yearsSince === 1 ? ' year' : ' years')
                      : ''}
                  </>
                }
              >
                {occurrence.event.title}
              </PlanText>
            </button>
          ))}
        </section>
      )}
      {space.prefs.showShopping && (
        <section>
          <div className="shop-summary">
            <Chapter
              title={inStore ? 'Resume shop' : 'Shopping'}
              meta={
                shoppingReady
                  ? remaining.length
                    ? remaining.length + ' left'
                    : items.length
                      ? 'All bought'
                      : 'Empty'
                  : ''
              }
              open={openShopping}
            />
            {remaining.length > 0 && (
              <button
                className="show-items"
                aria-expanded={expanded}
                aria-label={
                  expanded ? 'Hide shopping items' : 'Show shopping items'
                }
                onClick={() => setExpanded(!expanded)}
              >
                <Icon name="down" size={18} />
              </button>
            )}
          </div>
          {shoppingReady && items.length > 0 && (
            <div
              className="measure"
              role="progressbar"
              aria-label="Items bought"
              aria-valuenow={items.length - remaining.length}
              aria-valuemax={items.length}
            >
              <span
                style={{
                  width:
                    (100 * (items.length - remaining.length)) / items.length +
                    '%',
                }}
              />
            </div>
          )}
          {expanded &&
            remaining.map((item) => (
              <div key={item.id} className="writing-line" data-shop-row="">
                <button
                  className="check-item"
                  aria-label={'Mark ' + item.name + ' as bought'}
                  onClick={() =>
                    onShoppingChange(
                      items.map((row) =>
                        row.id === item.id ? { ...row, purchased: true } : row,
                      ),
                    )
                  }
                >
                  <span />
                </button>
                <button
                  className="list-ink"
                  onClick={() => setEditingItem(item)}
                >
                  {item.name}
                  {item.quantity && item.quantity !== '1' && (
                    <small>{item.quantity}</small>
                  )}
                </button>
              </div>
            ))}
        </section>
      )}
      <EntryBoard now={today} create={create} />
      {space.prefs.showActivity && <ActivityFeed today={today} />}
      <Link
        className="chapter"
        to={
          '/app/settings' +
          (!space.partners.length
            ? '#partner'
            : space.prefs.books || space.prefs.hand || space.prefs.paper
              ? ''
              : '#notebooks')
        }
      >
        Settings
        <small>
          {!space.partners.length
            ? 'Invite a partner'
            : space.prefs.books || space.prefs.hand || space.prefs.paper
              ? 'Manage your space'
              : 'Make it yours'}
        </small>
        <Icon name="next" size={16} />
      </Link>
      {editingItem && (
        <ShoppingEditSheet
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={(changes) => {
            onShoppingChange(
              items.map((item) =>
                item.id === editingItem.id ? { ...item, ...changes } : item,
              ),
            )
            setEditingItem(null)
          }}
          onDelete={() => {
            onShoppingChange(items.filter((item) => item.id !== editingItem.id))
            setEditingItem(null)
          }}
        />
      )}
    </div>
  )
}
