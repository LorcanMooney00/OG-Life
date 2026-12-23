import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type TouchEvent,
} from 'react'
import { useSlide, useSlidingPill } from '../hooks/useMotion'
import { useDominantHorizontalSwipe } from '../hooks/useDominantHorizontalSwipe'
import { calendarGrid, inMonth, mondayOf } from '../lib/calendarGrid'
import {
  collectOccurrencesInRange,
  occurrenceNear,
  type EventOccurrence,
} from '../lib/calendarOccurrences'
import { addDays, formatLongDate, parseYmd, toYmd } from '../lib/date'
import { tickId } from '../lib/eventChecks'
import { newEvent } from '../lib/newEvent'
import { mergePlan } from '../lib/planner'
import { weekOf, weekPlans } from '../lib/weekPlans'
import type { CalendarEvent } from '../types'
import { TurningPage } from './TurningPage'
import { Icon, Sheet, SheetClose, WeekStrip } from './Design'
import { EventSheet } from './EventSheet'
import { useSpace, ownerTone } from '../lib/space'
import { CalendarSchedule, EventRow, PenRing } from './CalendarSchedule'
import { AnyDay, WeekLeft, WeekList } from './CalendarWeek'
import { WritingLine, type Drafts } from './WritingLine'
import './CalendarView.css'

type Props = {
  requestedView: string | null
  events: CalendarEvent[]
  /** To-dos that last week ended without. See `Leftovers`. */
  leftovers: CalendarEvent[]
  onMoveLeftovers: () => void
  selected: Date
  ready: boolean
  loadFailed: boolean
  onSelect: (date: Date, view?: string) => void
  onChange: (events: CalendarEvent[]) => void
}

const views = ['Day', 'Week', 'Month', 'Agenda'] as const
const monthName = new Intl.DateTimeFormat(undefined, { month: 'long' })
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' })

/** Ruled over the days in pencil, so every line can run on past its corner. */
function Ruling({ weeks }: { weeks: number }) {
  return (
    <>
      {Array.from({ length: weeks + 1 }, (_, i) => (
        <i className="cal-ruled" style={{ gridRow: i + 2 }} key={'row' + i} />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <i
          className="cal-ruled down"
          style={{ gridColumn: i + 1, gridRow: 2 }}
          key={'column' + i}
        />
      ))}
    </>
  )
}

function MonthPicker({
  selected,
  onSelect,
  onClose,
}: Pick<Props, 'selected' | 'onSelect'> & { onClose: () => void }) {
  const [year, setYear] = useState(selected.getFullYear())
  return (
    <Sheet title="Jump to month" onClose={onClose}>
      <div className="sheet-heading">
        <h2>Jump to month</h2>
        <SheetClose>Cancel</SheetClose>
      </div>
      <div className="cal-year">
        <button
          className="round-button"
          aria-label="Previous year"
          disabled={year <= 1000}
          onClick={() => setYear(year - 1)}
        >
          <Icon name="prev" />
        </button>
        <strong aria-live="polite">{year}</strong>
        <button
          className="round-button"
          aria-label="Next year"
          disabled={year >= 9999}
          onClick={() => setYear(year + 1)}
        >
          <Icon name="next" />
        </button>
      </div>
      <div className="cal-picker">
        {Array.from({ length: 12 }, (_, i) => (
          <button
            key={i}
            aria-pressed={
              year === selected.getFullYear() && i === selected.getMonth()
            }
            onClick={() => {
              onSelect(inMonth(selected, year, i))
              onClose()
            }}
          >
            {monthName.format(new Date(year, i, 1))}
          </button>
        ))}
      </div>
    </Sheet>
  )
}

export function CalendarView({
  requestedView,
  events,
  leftovers,
  onMoveLeftovers,
  selected,
  ready,
  loadFailed,
  onSelect,
  onChange,
}: Props) {
  const space = useSpace()
  const view = views.find((v) => v === requestedView) ?? 'Month'
  const [editor, setEditor] = useState<{
    date: Date
    event?: CalendarEvent
    forWeek?: boolean
  } | null>(null)
  const [jump, setJump] = useState(false)
  const [query, setQuery] = useState('')
  // Half-written words wait while another page is looked at.
  const drafts = useState<Drafts>({})
  const root = useRef<HTMLDivElement>(null)
  const details = useRef<HTMLElement>(null)
  const year = selected.getFullYear()
  const month = selected.getMonth()
  const selectedKey = toYmd(selected)
  const now = new Date()
  const today = toYmd(now)
  const grid = useMemo(() => calendarGrid(year, month), [year, month])
  const byDay = useMemo(() => {
    const groups = new Map<string, EventOccurrence[]>()
    if (!ready) return groups
    for (const entry of collectOccurrencesInRange(
      events,
      grid.start,
      grid.end,
    )) {
      const group = groups.get(entry.ymd)
      if (group) group.push(entry)
      else groups.set(entry.ymd, [entry])
    }
    return groups
  }, [events, grid, ready])
  const dayEvents = byDay.get(selectedKey) ?? []
  const upcoming = [...byDay.values()]
    .filter((group) => group[0].ymd > selectedKey)
    .slice(0, 3)
  const isDay = view === 'Day'
  const isWeek = view === 'Week'
  const start = mondayOf(selected)
  const plansIn = (monday: Date) => weekPlans(events, monday)
  const plans = plansIn(start)
  const modes = useSlidingPill<HTMLDivElement>(view)
  const periodPage = isDay
    ? Date.parse(selectedKey) / 86400000
    : isWeek
      ? Date.parse(toYmd(start)) / 604800000
      : year * 12 + month
  const detailTitle = useSlide<HTMLDivElement>(
    isDay ? 0 : Date.parse(selectedKey),
    14,
  )
  const changeView = (next: typeof view, date = selected) => {
    onSelect(date, next)
    setQuery('')
    root.current?.scrollIntoView({ block: 'start' })
  }
  // Keep the first event clear of the hold control without hiding the month.
  const selectDay = (date: Date) => {
    onSelect(date)
    requestAnimationFrame(() => {
      const first = details.current?.querySelector('.cal-event, .cal-status')
      if (first && window.matchMedia('(max-width: 870px)').matches) {
        first.scrollIntoView({
          block: 'nearest',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 'instant'
            : 'smooth',
        })
      }
    })
  }
  const goToDay = (date: Date) => {
    changeView('Day', date)
  }
  /** Opens that week on the same day of it as now. */
  const goToWeek = (date: Date) => {
    const day = addDays(mondayOf(date), (selected.getDay() + 6) % 7)
    if (!isWeek || toYmd(day) !== selectedKey) changeView('Week', day)
  }
  const add = (event: CalendarEvent) => onChange([...events, event])
  const edit = (event: CalendarEvent, date = selected) =>
    setEditor({ event, date })
  const shift = (step: number) => {
    onSelect(
      isDay
        ? addDays(selected, step)
        : isWeek
          ? addDays(selected, 7 * step)
          : inMonth(selected, year, month + step),
    )
    root.current?.scrollIntoView({ block: 'start' })
  }
  const turn = useDominantHorizontalSwipe({
    onSwipeLeft: () => shift(1),
    onSwipeRight: () => shift(-1),
  })
  const swipe = {
    ...turn,
    onTouchStart: (e: TouchEvent) => {
      if (!(e.target as Element).closest('input,.goal-draft'))
        turn.onTouchStart(e)
    },
  }
  const navigateGrid = (e: KeyboardEvent<HTMLButtonElement>, date: Date) => {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    }
    if (!(e.key in moves)) return
    e.preventDefault()
    const next = addDays(date, moves[e.key])
    onSelect(next)
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLButtonElement>('[data-day="' + toYmd(next) + '"]')
        ?.focus(),
    )
  }
  const loading = (
    <p className="cal-status" role="status">
      {loadFailed ? 'This month couldn’t be loaded.' : 'Loading events…'}
    </p>
  )
  const period = isDay ? 'day' : isWeek ? 'week' : 'month'

  return (
    <div className="cal" ref={root} data-view={view}>
      <div className="cal-toolbar">
        <h1 aria-live="polite">
          <button
            className="cal-jump"
            aria-haspopup="dialog"
            title="Jump to month"
            onClick={() => setJump(true)}
          >
            {monthName.format(selected)} <span>{year}</span>
            <Icon name="down" size={18} />
          </button>
        </h1>
        <div className="cal-nav">
          <button aria-label={'Previous ' + period} onClick={() => shift(-1)}>
            <Icon name="prev" />
          </button>
          <button
            aria-label="Today"
            onClick={() => {
              changeView(view === 'Agenda' ? 'Month' : view, new Date())
            }}
          >
            Today
          </button>
          <button aria-label={'Next ' + period} onClick={() => shift(1)}>
            <Icon name="next" />
          </button>
        </div>
        <div
          ref={modes}
          className="segmented"
          role="group"
          aria-label="Calendar view"
        >
          {views.map((v) => (
            <button
              key={v}
              aria-pressed={v === view}
              onClick={() => changeView(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <button
          className="primary cal-add"
          data-add-here=""
          disabled={!ready}
          onClick={() => setEditor({ date: selected })}
          aria-label="Add event"
        >
          <Icon name="plus" size={19} />
          <span>
            Add<span className="cal-add-long"> event</span>
          </span>
        </button>
      </div>
      <TurningPage key={view} page={periodPage}>
        {view === 'Month' || isDay ? (
          <div className="cal-layout">
            {isDay ? (
              <WeekStrip
                date={selected}
                counts={
                  new Map([...byDay].map(([key, rows]) => [key, rows.length]))
                }
                onSelect={onSelect}
              />
            ) : (
              <section
                className="panel cal-month"
                aria-label={monthName.format(selected) + ' ' + year}
                {...swipe}
              >
                <div className="cal-grid">
                  {grid.days.slice(0, 7).map((d) => (
                    <span className="cal-weekday" key={d.getDay()}>
                      {weekday.format(d)}
                    </span>
                  ))}
                  {grid.days.map((date) => {
                    const key = toYmd(date)
                    const rows = byDay.get(key) ?? []
                    const active = key === selectedKey
                    return (
                      <button
                        key={key}
                        className="cal-day"
                        data-day={key}
                        data-bookmarked={
                          space.prefs.markedDay === key || undefined
                        }
                        data-outside={date.getMonth() !== month || undefined}
                        data-past={key < today || undefined}
                        onClick={() => selectDay(date)}
                        onKeyDown={(e) => navigateGrid(e, date)}
                        aria-label={
                          formatLongDate(date) +
                          (ready
                            ? ', ' +
                              rows.length +
                              (rows.length === 1 ? ' event' : ' events')
                            : '')
                        }
                        aria-current={key === today ? 'date' : undefined}
                        tabIndex={active ? 0 : -1}
                        aria-pressed={active}
                        title={
                          rows.map(({ event }) => event.title).join('\n') ||
                          undefined
                        }
                      >
                        {active && <PenRing />}
                        <span className="cal-num">{date.getDate()}</span>
                        <span className="cal-marks" aria-hidden="true">
                          {rows.slice(0, 3).map(({ event }) => (
                            <span
                              className="cal-chip"
                              data-kind={ownerTone(event, space)}
                              key={event.id}
                            >
                              {event.title}
                            </span>
                          ))}
                          {rows.length > 2 && (
                            <span className="cal-more">
                              +{rows.length - 2} more
                            </span>
                          )}
                        </span>
                      </button>
                    )
                  })}
                  <Ruling weeks={grid.days.length / 7} />
                </div>
                {space.partners.length > 0 && (
                  <div className="cal-key">
                    <span data-kind="together">Together</span>
                    <span data-kind="self">You</span>
                    <span data-kind="partner">
                      {space.partners.length > 1
                        ? 'Partners'
                        : space.partners[0].name}
                    </span>
                  </div>
                )}
              </section>
            )}

            <section
              {...(isDay ? swipe : {})}
              ref={details}
              className="panel cal-detail"
              aria-label="Selected day"
            >
              <div className="cal-detail-head" aria-live="polite">
                <div ref={detailTitle}>
                  <p className="section-label">
                    {selectedKey === today ? 'Today · ' : ''}
                    {selected.toLocaleDateString(undefined, {
                      weekday: 'long',
                    })}
                  </p>
                  <h2>
                    {selected.toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'long',
                    })}
                  </h2>
                </div>
                <button
                  type="button"
                  className="day-ribbon"
                  aria-pressed={space.prefs.markedDay === selectedKey}
                  title={
                    space.prefs.markedDay === selectedKey
                      ? 'Remove bookmark'
                      : 'Bookmark this day on the shelf'
                  }
                  aria-label={
                    space.prefs.markedDay === selectedKey
                      ? 'Remove bookmark'
                      : 'Bookmark this day on the shelf'
                  }
                  onClick={() =>
                    space.customize({
                      markedDay:
                        space.prefs.markedDay === selectedKey
                          ? ''
                          : selectedKey,
                    })
                  }
                >
                  <Icon name="ribbon" size={23} />
                </button>
              </div>
              {!ready ? (
                loading
              ) : (
                <>
                  {dayEvents.length ? (
                    dayEvents.map(({ event }) => (
                      <EventRow
                        ymd={selectedKey}
                        key={event.id}
                        event={event}
                        onEdit={edit}
                      />
                    ))
                  ) : (
                    <p className="cal-status">No events scheduled.</p>
                  )}
                  {isDay && (
                    <>
                      <div hidden={selectedKey < today}>
                        <WritingLine
                          page={selectedKey}
                          kept={drafts}
                          noun="plan"
                          placeholder={
                            'Add something for ' +
                            (selectedKey === today
                              ? 'today'
                              : selectedKey === toYmd(addDays(now, 1))
                                ? 'tomorrow'
                                : selected.toLocaleDateString(undefined, {
                                    weekday: 'long',
                                  }))
                          }
                          onWrite={(title) =>
                            add(newEvent({ title, eventDate: selectedKey }))
                          }
                        />
                      </div>
                      <AnyDay
                        plans={plans}
                        date={selected}
                        today={now}
                        onOpen={goToWeek}
                        onEdit={edit}
                      />
                    </>
                  )}
                  {!isDay && (
                    <WeekLeft
                      plans={plans}
                      date={selected}
                      today={now}
                      onOpen={goToWeek}
                    />
                  )}
                  {upcoming.length > 0 && (
                    <div className="cal-later">
                      <h3>Upcoming</h3>
                      {upcoming.map(([first, ...others]) => (
                        <button
                          key={first.ymd}
                          onClick={() => {
                            onSelect(first.date)
                            details.current
                              ?.querySelector('h2')
                              ?.scrollIntoView({ block: 'nearest' })
                          }}
                        >
                          <span className="cal-stamp">
                            <small>{weekday.format(first.date)}</small>
                            {first.date.getDate()}
                          </span>
                          <span className="cal-next-name">
                            <b>{first.event.title}</b>
                            {others.length > 0 && (
                              <small>+{others.length} more</small>
                            )}
                          </span>
                          <Icon name="next" size={15} />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        ) : (
          <section className="panel cal-list" {...swipe}>
            {isWeek ? (
              <WeekList
                date={selected}
                today={now}
                ready={ready}
                plansIn={plansIn}
                leftovers={leftovers}
                onMoveLeftovers={onMoveLeftovers}
                drafts={drafts}
                onOpen={goToWeek}
                onEdit={edit}
                onAdd={add}
              />
            ) : (
              <div className="cal-search">
                <Icon name="search" size={18} />
                <input
                  type="search"
                  aria-label="Search events this month"
                  placeholder={
                    'Search ' + monthName.format(selected) + ' events'
                  }
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button className="text-action" onClick={() => setQuery('')}>
                    Clear
                  </button>
                )}
              </div>
            )}
            <div>
              {ready ? (
                <CalendarSchedule
                  days={
                    isWeek
                      ? Array.from({ length: 7 }, (_, i) => addDays(start, i))
                      : grid.days.filter((day) => day.getMonth() === month)
                  }
                  byDay={byDay}
                  plansIn={isWeek ? undefined : plansIn}
                  today={today}
                  query={query}
                  onSelect={goToDay}
                  onOpenWeek={goToWeek}
                  onAdd={(date, forWeek) => setEditor({ date, forWeek })}
                  onEdit={edit}
                />
              ) : (
                loading
              )}
            </div>
          </section>
        )}
      </TurningPage>
      {jump && (
        <MonthPicker
          selected={selected}
          onSelect={(date) => {
            onSelect(date)
            setQuery('')
          }}
          onClose={() => setJump(false)}
        />
      )}
      {editor && (
        <EventSheet
          date={toYmd(editor.date)}
          forWeek={editor.forWeek}
          event={editor.event}
          onClose={() => setEditor(null)}
          onSave={(edited, opened) => {
            const { event: shown, date } = editor
            const event = events.find((ev) => ev.id === edited.id)
            const next = event ? mergePlan(event, opened, edited) : edited
            const open = occurrenceNear(shown ?? next, toYmd(date))
            const ymd = shown ? occurrenceNear(next, open) : next.eventDate
            // What is new or has moved is opened, or it would seem to be gone.
            if (!shown || ymd !== open || !!shown.forWeek !== !!next.forWeek) {
              setQuery('')
              if (next.forWeek) goToWeek(parseYmd(ymd))
              else if (shown?.forWeek) goToDay(parseYmd(ymd))
              else onSelect(parseYmd(ymd))
            }
            // Saving something that a partner has just deleted puts it back.
            if (!event) return add(next)
            onChange(events.map((ev) => (ev.id === next.id ? next : ev)))
            // Ticks go by the day once something repeats. This one follows it,
            // but only within its week, or it would tick what nobody has done.
            const tick = tickId(next, ymd)
            if (
              tick !== tickId(event, open) &&
              space.ticks.has(tickId(event, open)) &&
              weekOf(ymd) === weekOf(open)
            )
              space.setTicked([tick], next.title, true)
          }}
          onDelete={
            editor.event &&
            (() => onChange(events.filter((ev) => ev.id !== editor.event?.id)))
          }
        />
      )}
    </div>
  )
}
