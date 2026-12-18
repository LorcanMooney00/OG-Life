import { useSlide } from '../hooks/useMotion'
import { useMemo, useState } from 'react'
import { useSpace, ownerTone, attendee } from '../lib/space'
import { SharedHero, EveningPlanner, ActivityFeed } from './SharedHome'
import { EntryBoard, type Action } from './QuickAdd'
import { Icon, WeekStrip } from './Design'
import { EventSheet } from './EventSheet'
import { ShoppingEditSheet } from './shopping/ShoppingEditSheet'
import { ShoppingComposer } from './shopping/ShoppingComposer'
import {
  addDays,
  anniversaryCountdownLabel,
  formatClockTime,
  formatNextWhen,
  formatShortDayLabel,
  toYmd,
} from '../lib/date'
import {
  collectOccurrencesInRange,
  findNextOccurrence,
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
  openCalendar: (date: Date) => void
  openShopping: () => void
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
  const [picked, setPicked] = useState<Date | null>(null)
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null)
  const [adding, setAdding] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const weekStart = addDays(today, -((today.getDay() + 6) % 7))
  const selected =
    picked &&
    toYmd(picked) >= toYmd(weekStart) &&
    toYmd(picked) < toYmd(addDays(weekStart, 7))
      ? picked
      : today
  const isToday = toYmd(selected) === toYmd(today)
  const { occurrences, next, celebrations } = useMemo(
    () => ({
      occurrences: collectOccurrencesInRange(
        events,
        addDays(today, -6),
        addDays(today, 14),
      ),
      next: findNextOccurrence(events, today, 30),
      celebrations: findUpcomingAnniversaries(events, today, 7),
    }),
    [events, today],
  )
  const selectedEvents = occurrences.filter((o) => o.ymd === toYmd(selected))
  const nextIndex = selectedEvents.findIndex(
    (o) => o.event.id === next?.event.id && o.ymd === next.ymd,
  )
  const previewStart = Math.max(
    0,
    Math.min(nextIndex, selectedEvents.length - 3),
  )
  const visibleEvents = expanded
    ? selectedEvents
    : selectedEvents.slice(previewStart, previewStart + 3)
  const upcoming = occurrences
    .filter((o) => o.ymd > toYmd(today) && o.ymd !== toYmd(selected))
    .slice(0, 3)
  if (
    !upcoming.length &&
    next &&
    next.ymd > toYmd(selected) &&
    next.ymd > toYmd(addDays(today, 14))
  ) {
    upcoming.push(next)
  }
  const dayContent = useSlide<HTMLDivElement>(Date.parse(toYmd(selected)), 16)
  const remaining = items.filter((item) => !item.purchased)

  function agendaRow(o: EventOccurrence, showDate = false) {
    const isNext = next?.event.id === o.event.id && next.ymd === o.ymd
    const clock = formatClockTime(o.event.eventTime) ?? 'All day'
    const countdown =
      isNext &&
      o.event.eventTime &&
      formatNextWhen(o.date, o.event.eventTime, today).countdown
    return (
      <button
        key={o.event.id + o.ymd}
        className="data-row agenda-row"
        data-kind={ownerTone(o.event, space)}
        onClick={() => openCalendar(o.date)}
      >
        <span className="row-date">
          {showDate ? formatShortDayLabel(o.date) : clock}
        </span>
        <span className="agenda-details">
          <b>{o.event.title}</b>
          {space.partners.length > 0 && (
            <small>{attendee(o.event, space)}</small>
          )}
          {showDate ? (
            <small>{clock}</small>
          ) : (
            o.event.notes && <small>{o.event.notes}</small>
          )}
        </span>
        {isNext && <span className="next-label">{countdown || 'Next up'}</span>}
        <Icon name="next" size={15} />
      </button>
    )
  }

  return (
    <>
      <SharedHero
        today={today}
        events={events}
        openCalendar={openCalendar}
        ready={calendarReady}
      />
      {planning && (
        <EveningPlanner
          today={today}
          events={events}
          close={() => setPlanning(false)}
          onAddEvent={onAddEvent}
        />
      )}
      <div className="glance">
        <button onClick={() => setPlanning(true)} disabled={!calendarReady}>
          <Icon name="moon" size={18} />
          <span>Free evenings</span>
          <Icon name="next" size={15} />
        </button>
        <button onClick={openShopping}>
          <Icon name="shopping" size={18} />
          <span>{inStore ? 'Resume shop' : 'Shopping'}</span>
          <b>{shoppingReady ? remaining.length : '–'}</b>
        </button>
        <button
          onClick={() =>
            document.getElementById('home-board')?.scrollIntoView({
              block: 'start',
              behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 'instant'
                : 'smooth',
            })
          }
        >
          <Icon name="bell" size={18} />
          <span>Reminders</span>
          <b>
            {space.ready
              ? space.entries.filter((row) => row.due_at && !row.done).length
              : '–'}
          </b>
        </button>
      </div>
      <div className="home-columns">
        <div className="home-stack">
          <section className="panel home-card day-plan">
            <WeekStrip
              date={today}
              selected={selected}
              markedDays={new Set(occurrences.map((o) => o.ymd))}
              onSelect={(day) => {
                setPicked(day)
                setExpanded(false)
              }}
            />
            <div className="panel-heading">
              <span className="icon-tile">
                <Icon name="calendar" />
              </span>
              <h2>{isToday ? 'Today' : formatShortDayLabel(selected)}</h2>
              <button
                className="secondary quick-event"
                disabled={!calendarReady}
                onClick={() => setAdding(true)}
              >
                <Icon name="plus" size={16} />
                Add event
              </button>
            </div>
            <div ref={dayContent} aria-live="polite">
              {!calendarReady ? (
                <p className="empty-line">
                  {agendaFailed
                    ? 'Your agenda is unavailable. Refresh to try again.'
                    : 'Loading events…'}
                </p>
              ) : !selectedEvents.length ? (
                <p className="empty-line">
                  {isToday
                    ? 'Your calendar is clear today.'
                    : 'No events scheduled.'}
                </p>
              ) : (
                <>{visibleEvents.map((o) => agendaRow(o))}</>
              )}
            </div>
            <div className="agenda-actions">
              {selectedEvents.length > 3 && (
                <button
                  className="text-action card-action"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded
                    ? 'Show less'
                    : 'Show all ' + selectedEvents.length + ' events'}
                </button>
              )}
              <button
                className="text-action card-action"
                onClick={() => openCalendar(selected)}
              >
                Open calendar
                <Icon name="arrow" size={16} />
              </button>
            </div>
          </section>
          {upcoming.length > 0 && (
            <section className="panel home-card upcoming">
              <h2>Coming up</h2>
              {upcoming.map((o) => agendaRow(o, true))}
            </section>
          )}
          {celebrations.length > 0 && (
            <section className="panel home-card celebrations">
              <div className="panel-heading">
                <span className="icon-tile honey">
                  <Icon name="heart" />
                </span>
                <h2>Celebrations</h2>
              </div>
              {celebrations.map(({ occurrence, daysUntil, yearsSince }) => (
                <button
                  className="data-row"
                  key={occurrence.event.id + occurrence.ymd}
                  onClick={() => openCalendar(occurrence.date)}
                >
                  <span className="row-date">
                    {formatShortDayLabel(occurrence.date)}
                  </span>
                  <span>
                    <b>{occurrence.event.title}</b>
                    <small>
                      {anniversaryCountdownLabel(daysUntil)}
                      {yearsSince > 0 &&
                        ` · ${yearsSince} ${yearsSince === 1 ? 'year' : 'years'}`}
                    </small>
                  </span>
                  <Icon name="next" size={16} />
                </button>
              ))}
            </section>
          )}
        </div>
        <div className="home-stack">
          <div id="home-board">
            <EntryBoard now={today} create={create} />
          </div>
          {space.prefs.showShopping && (
            <section className="panel home-card shopping-preview">
              <div className="panel-heading">
                <span className="icon-tile honey">
                  <Icon name="shopping" />
                </span>
                <h2>Shopping list</h2>
                {shoppingReady && (
                  <span className="count">{remaining.length}</span>
                )}
                <button
                  className="round-button"
                  aria-label="Open shopping list"
                  onClick={openShopping}
                >
                  <Icon name="arrow" size={17} />
                </button>
              </div>
              {!shoppingReady ? (
                <p className="empty-line">Loading your list…</p>
              ) : (
                <>
                  {inStore && (
                    <button
                      className="secondary resume-shop"
                      onClick={openShopping}
                    >
                      <Icon name="cart" size={18} />
                      Resume shop
                      <Icon name="arrow" size={16} />
                    </button>
                  )}
                  <ShoppingComposer items={items} onChange={onShoppingChange} />
                  {!remaining.length ? (
                    <p className="empty-line">Your shopping list is clear.</p>
                  ) : (
                    remaining.slice(0, 5).map((i) => (
                      <div data-shop-row="" key={i.id} className="data-row">
                        <button
                          className="check-item"
                          aria-label={`Mark ${i.name} as bought`}
                          onClick={() =>
                            onShoppingChange(
                              items.map((item) =>
                                item.id === i.id
                                  ? { ...item, purchased: true }
                                  : item,
                              ),
                            )
                          }
                        >
                          <span />
                        </button>
                        <button
                          className="shop-item"
                          onClick={() => setEditingItem(i)}
                        >
                          <b>{i.name}</b>
                          {i.quantity && i.quantity !== '1' && (
                            <small>{i.quantity}</small>
                          )}
                          <Icon name="next" size={15} />
                        </button>
                      </div>
                    ))
                  )}
                  {remaining.length > 5 && !inStore && (
                    <button
                      className="text-action card-action"
                      onClick={openShopping}
                    >
                      View all {remaining.length} items{' '}
                      <Icon name="arrow" size={15} />
                    </button>
                  )}
                </>
              )}
            </section>
          )}
          {space.prefs.showActivity && <ActivityFeed today={today} />}
        </div>
      </div>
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
      {adding && (
        <EventSheet
          date={toYmd(selected)}
          onClose={() => setAdding(false)}
          onSave={onAddEvent}
        />
      )}
    </>
  )
}
