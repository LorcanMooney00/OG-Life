import { EventCheck } from './EventCheck'
import { Link } from 'react-router-dom'
import { useMemo, useState } from 'react'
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
        {title}
        <small>{meta}</small>
        <Icon name="next" size={16} />
      </button>
    </h2>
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
          <span>{o.event.title}</span>
          {withDay ? (
            <small>{formatClockTime(o.event.eventTime) ?? 'All day'}</small>
          ) : (
            space.partners.length > 0 && (
              <small>{attendee(o.event, space)}</small>
            )
          )}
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
        style={
          photo
            ? {
                backgroundImage:
                  'linear-gradient(90deg,#181411bc,#1f130f38),url(' +
                  artwork +
                  ')',
              }
            : undefined
        }
      >
        <h1>
          {today.toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </h1>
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
        <section>
          <div className="week-heading">
            <h2>
              <button
                className="chapter"
                onClick={() => openCalendar(today, 'Week')}
              >
                This week <Icon name="next" size={16} />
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
          <h2>Celebrations</h2>
          {celebrations.map(({ occurrence, daysUntil, yearsSince }) => (
            <button
              key={occurrence.event.id + occurrence.ymd}
              className="writing-line"
              onClick={() => openCalendar(occurrence.date)}
            >
              <span>{occurrence.event.title}</span>
              <small>
                {anniversaryCountdownLabel(daysUntil)}
                {yearsSince > 0
                  ? ' · ' + yearsSince + (yearsSince === 1 ? ' year' : ' years')
                  : ''}
              </small>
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
