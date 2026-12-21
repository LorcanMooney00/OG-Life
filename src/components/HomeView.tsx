import { Link } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { useSpace, attendee } from '../lib/space'
import { OverviewSetup, EveningPlanner, ActivityFeed } from './SharedHome'
import { EntryBoard, type Action } from './QuickAdd'
import { WeekStrip } from './Design'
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
  arrow = false,
}: {
  title: string
  meta: string
  open: () => void
  arrow?: boolean
}) {
  return (
    <h2>
      <button className="chapter" onClick={open}>
        {title}
        <small>{meta}</small>
        {arrow && <span aria-hidden="true">↗</span>}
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
  const first = mondayOf(today)
  const end = addDays(first, 6)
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
  const hour = today.getHours()
  const part =
    hour < 5 || hour >= 22
      ? 'night'
      : hour < 12
        ? 'morning'
        : hour < 17
          ? 'afternoon'
          : 'evening'
  const remaining = items.filter((item) => !item.purchased)
  const photo = space.prefs.wallpaper
  const artwork = photo.startsWith('data:image/jpeg;')
    ? photo
    : photo === 'mist'
      ? '/moonrise.webp'
      : '/coast.webp'
  function entry(o: EventOccurrence, withDay = false) {
    return (
      <button
        key={o.ymd + o.event.id}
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
          space.partners.length > 0 && <small>{attendee(o.event, space)}</small>
        )}
      </button>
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
        <p>
          {today.toLocaleDateString(undefined, { weekday: 'long' })} {part}
        </p>
        <h1>
          {today.toLocaleDateString(undefined, {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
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
                : 'No events yet'
          }
          open={() => openCalendar(today)}
          arrow={day.length > 0}
        />
        {!calendarReady ? (
          <p className="writing-line">
            {agendaFailed
              ? 'Agenda unavailable. Pull down to retry.'
              : 'Loading events…'}
          </p>
        ) : (
          <>
            {day.slice(0, 4).map((o) => entry(o))}
            {!day.length ? (
              <button className="writing-line" onClick={() => create('event')}>
                Write a plan for today
              </button>
            ) : (
              <button
                className="ink-link"
                onClick={() =>
                  day.length > 4 ? openCalendar(today) : create('event')
                }
              >
                {day.length > 4 ? 'See all events' : 'Add an event'}
              </button>
            )}
          </>
        )}
      </section>
      <section>
        <Chapter
          title="This week"
          meta={
            first.toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'long',
            }) +
            ' – ' +
            end.toLocaleDateString(undefined, {
              day: 'numeric',
              month: first.getMonth() !== end.getMonth() ? 'short' : undefined,
            })
          }
          open={() => openCalendar(today, 'Week')}
          arrow={week.length > 0}
        />
        {week.slice(0, 3).map((o) => entry(o, true))}
        {calendarReady && !week.length && (
          <button
            className="writing-line"
            onClick={() => openCalendar(today, 'Week')}
          >
            Plan the week
          </button>
        )}
        {calendarReady && (
          <button className="ink-link" onClick={() => setPlanning(true)}>
            Find free evenings
          </button>
        )}
      </section>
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
          <Chapter
            title={inStore ? 'Resume shop' : 'Shopping'}
            meta={
              shoppingReady
                ? items.length
                  ? items.length -
                    remaining.length +
                    ' of ' +
                    items.length +
                    ' bought'
                  : 'Blank'
                : ''
            }
            open={openShopping}
            arrow={items.length > 0}
          />
          {shoppingReady && items.length > 0 && (
            <div className="measure">
              <span
                style={{
                  width:
                    (100 * (items.length - remaining.length)) / items.length +
                    '%',
                }}
              />
            </div>
          )}
          {remaining.slice(0, 3).map((item) => (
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
              <button className="list-ink" onClick={() => setEditingItem(item)}>
                {item.name}
                {item.quantity && item.quantity !== '1' && (
                  <small>{item.quantity}</small>
                )}
              </button>
            </div>
          ))}
          {shoppingReady &&
            (!remaining.length ? (
              <button
                className="writing-line"
                onClick={() => create('shopping')}
              >
                Add to the list
              </button>
            ) : (
              remaining.length > 3 && (
                <button className="ink-link" onClick={openShopping}>
                  {remaining.length - 3} more on the list
                </button>
              )
            ))}
        </section>
      )}
      <EntryBoard now={today} create={create} />
      {space.prefs.showActivity && <ActivityFeed today={today} />}
      <Link className="chapter" to="/app/settings">
        Settings
        <small>
          {space.partners.length ? 'Manage your space' : 'Invite a partner'}
        </small>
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
