import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSpace, relativeTime, type Entry } from '../lib/space'
import { mondayOf } from '../lib/calendarGrid'
import { toYmd, formatShortDayLabel, formatClockTime } from '../lib/date'
import type { Goal } from '../lib/goals'
import { weekName } from '../lib/weekPlans'
import type { CalendarEvent, ShoppingItem } from '../types'
import { EventSheet } from './EventSheet'
import { GoalSheet } from './goals/GoalSheet'
import { ShopLine } from './shopping/ShopLine'
import { Icon, Sheet, SheetClose } from './Design'

export type Action =
  | 'menu'
  | 'entry'
  | 'event'
  | 'todo'
  | 'goal'
  | 'shopping'
  | 'note'
  | 'reminder'
const options = [
  ['event', 'calendar', 'Calendar event'],
  ['todo', 'check', 'To-do for '],
  ['goal', 'ribbon', 'Goal'],
  ['shopping', 'shopping', 'Shopping'],
  ['reminder', 'bell', 'Reminder'],
  ['note', 'note', 'Shared note'],
] as const

function localInput(date: Date) {
  return toYmd(date) + 'T' + date.toTimeString().slice(0, 5)
}
export function EntryEditor({
  entry,
  reminder,
  date,
  close,
}: {
  entry?: Entry
  reminder: boolean
  date: Date
  close: () => void
}) {
  const { me, partners, online, removeEntry, saveEntry, prefs, customize } =
    useSpace()
  const [body, setBody] = useState(entry?.body ?? '')
  const [due, setDue] = useState(() => {
    if (entry?.due_at) return localInput(new Date(entry.due_at))
    const start = new Date(date)
    start.setHours(9, 0, 0, 0)
    if (start <= new Date()) return localInput(new Date(Date.now() + 3600000))
    return localInput(start)
  })
  const [original] = useState({ body, due })
  const pinned = !!entry && prefs.pinnedNote === entry.id
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = (entry ? 'Edit ' : 'New ') + (reminder ? 'reminder' : 'note')
  async function run(remove = false) {
    setBusy(true)
    setError('')
    try {
      if (remove && entry) {
        await removeEntry(entry.id)
        if (pinned) customize({ pinnedNote: undefined })
      } else
        await saveEntry({
          id: entry?.id,
          body: body.trim(),
          due_at: reminder ? new Date(due).toISOString() : null,
        })
      close()
    } catch {
      setError(
        !navigator.onLine
          ? 'You’re offline. Keep this open and save again when you’re connected.'
          : remove
            ? 'Couldn’t delete this. Try again.'
            : 'Couldn’t save this. Try again.',
      )
      setBusy(false)
    }
  }
  return (
    <Sheet
      title={title}
      onClose={close}
      unsaved={body !== original.body || due !== original.due}
    >
      <div className="sheet-heading">
        <h2>{title}</h2>
        <SheetClose>Cancel</SheetClose>
      </div>
      <form
        className="form-stack entry-form"
        onSubmit={(e) => {
          e.preventDefault()
          void run()
        }}
      >
        <label>
          {reminder
            ? partners.length
              ? 'Remind us to'
              : 'Remind me to'
            : 'Note'}
          <textarea
            rows={reminder ? 2 : 5}
            required
            maxLength={2000}
            placeholder={reminder ? 'Book a table…' : 'Leave a note…'}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        {reminder && (
          <label>
            Due
            <input
              type="datetime-local"
              value={due}
              required
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
        )}
        <p className="series-note">
          {online
            ? 'Visible to linked partners.'
            : 'Saved only on this device.'}{' '}
          {reminder &&
            online &&
            'Devices with notifications enabled get an alert when it’s due.'}
        </p>
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy || !body.trim()}>
          {busy ? 'Saving…' : 'Save ' + (reminder ? 'reminder' : 'note')}
        </button>
        {entry && !reminder && (
          <button
            type="button"
            className="secondary"
            aria-pressed={pinned}
            onClick={() =>
              customize({ pinnedNote: pinned ? undefined : entry.id })
            }
          >
            {pinned ? 'Unpin from Overview' : 'Pin to Overview'}
          </button>
        )}
        {entry?.created_by === me.id &&
          (confirm ? (
            <div className="field-pair">
              <button
                type="button"
                className="secondary"
                onClick={() => setConfirm(false)}
              >
                Keep
              </button>
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => void run(true)}
              >
                Confirm delete
              </button>
            </div>
          ) : (
            <button
              className="danger"
              type="button"
              onClick={() => setConfirm(true)}
            >
              Delete
            </button>
          ))}
      </form>
    </Sheet>
  )
}
export function QuickAdd({
  action,
  setAction,
  date,
  addEvent,
  addGoal,
  items,
  shoppingChange,
  jotted,
  calendarReady,
  shoppingReady,
  goalsReady,
}: {
  action: Action
  setAction: (a: Action | null) => void
  date: Date
  addEvent: (event: CalendarEvent) => void
  addGoal: (goal: Goal) => void
  items: ShoppingItem[]
  shoppingChange: (items: ShoppingItem[]) => void
  /** The half-written words on the line for shopping. */
  jotted: [string, (text: string) => void]
  calendarReady: boolean
  shoppingReady: boolean
  goalsReady: boolean
}) {
  const { ready } = useSpace()
  const isReady = {
    event: calendarReady,
    todo: calendarReady,
    goal: goalsReady,
    shopping: shoppingReady,
    reminder: ready,
    note: ready,
  }
  const close = () => setAction(null)
  if (action === 'event' || action === 'todo') {
    const forWeek = action === 'todo'
    return (
      <EventSheet
        date={toYmd(forWeek ? mondayOf(date) : date)}
        forWeek={forWeek}
        onSave={addEvent}
        onClose={close}
      />
    )
  }
  if (action === 'goal')
    return (
      <GoalSheet
        date={date}
        onChange={(goal) => goal && addGoal(goal)}
        onClose={close}
      />
    )
  if (action === 'shopping')
    return (
      <Sheet title="Add to shopping" onClose={close}>
        <div className="sheet-heading">
          <h2>Add to shopping</h2>
          <SheetClose>Cancel</SheetClose>
        </div>
        <ShopLine
          items={items}
          kept={jotted}
          onChange={(next) => {
            shoppingChange(next)
            close()
          }}
        />
      </Sheet>
    )
  if (action === 'note' || action === 'reminder')
    return (
      <EntryEditor date={date} reminder={action === 'reminder'} close={close} />
    )
  return (
    <Sheet title="Add" onClose={close}>
      <div className="sheet-heading">
        <h2>
          {action === 'entry' ? 'Add to notes' : 'What would you like to add?'}
        </h2>
        <SheetClose>Cancel</SheetClose>
      </div>
      <div className="add-options">
        {(action === 'entry' ? options.slice(4) : options).map(
          ([kind, icon, label]) => (
            <button
              key={kind}
              disabled={!isReady[kind]}
              onClick={() => setAction(kind)}
            >
              <span className="icon-tile">
                <Icon name={icon} size={22} />
              </span>
              <span className="add-name">
                {label}
                {kind === 'todo' && weekName(date, new Date())}
              </span>
            </button>
          ),
        )}
      </div>
    </Sheet>
  )
}

export function EntryBoard({
  full = false,
  now,
  create,
}: {
  full?: boolean
  now: Date
  create: (action: Action) => void
}) {
  const { entries, partners, me, saveEntry, online, ready, prefs } = useSpace()
  const [editing, setEditing] = useState<Entry | null>(null)
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [error, setError] = useState(false)
  const [saving, setSaving] = useState('')
  const [crossed, setCrossed] = useState('')
  const reminders = entries
    .filter((e) => e.due_at && !e.done)
    .sort((a, b) => Date.parse(a.due_at!) - Date.parse(b.due_at!))
  const notes = entries.filter((e) => !e.due_at)
  const pinnedNote = notes.find((n) => n.id === prefs.pinnedNote)
  const finished = entries.filter((e) => e.done)
  const groups: Record<string, Entry[]> = {
    All: [...reminders, ...notes, ...finished],
    Notes: notes,
    Reminders: reminders,
    Done: finished,
  }
  const indexed = full
    ? entries.find((entry) => entry.id === params.get('entry'))
    : undefined
  const active = editing ?? indexed
  const selectedFilter = params.get('filter')
  const filter =
    selectedFilter && Object.hasOwn(groups, selectedFilter)
      ? selectedFilter
      : 'All'
  const visible = full
    ? groups[filter].filter((entry) =>
        entry.body
          .toLocaleLowerCase()
          .includes(query.trim().toLocaleLowerCase()),
      )
    : [
        ...reminders.slice(0, 2),
        ...(pinnedNote ? [pinnedNote] : notes.slice(0, 1)),
      ]
  const toggle = async (entry: Entry) => {
    setSaving(entry.id)
    setCrossed(entry.done ? '' : entry.id)
    setError(false)
    try {
      await saveEntry({ id: entry.id, done: !entry.done })
    } catch {
      setError(true)
    } finally {
      setSaving('')
    }
  }
  return (
    <section className={full ? 'notebook board' : 'board'}>
      {full ? (
        <div className="panel-heading">
          <h1>Notes & reminders</h1>
          <div className="new-entries">
            <button
              className="primary new-note"
              disabled={!ready}
              onClick={() => create('note')}
            >
              <Icon name="plus" />
              New note
            </button>
            <button
              className="primary new-note"
              disabled={!ready}
              onClick={() => create('reminder')}
            >
              <Icon name="bell" />
              New reminder
            </button>
          </div>
        </div>
      ) : (
        <h2>
          <Link className="chapter" to="/app?screen=notes">
            Notes & reminders
            <small>
              {reminders.length + notes.length > visible.length
                ? 'View all'
                : ''}
            </small>
            <Icon name="next" size={16} />
          </Link>
        </h2>
      )}
      {full && (
        <div className="note-tools">
          <div className="segmented" role="group" aria-label="Filter entries">
            {Object.keys(groups).map((label) => (
              <button
                key={label}
                aria-pressed={filter === label}
                onClick={() =>
                  setParams(
                    { screen: 'notes', filter: label },
                    { replace: true },
                  )
                }
              >
                {label}
              </button>
            ))}
          </div>
          <label className="input-wrap">
            <Icon name="search" size={18} />
            <input
              aria-label="Search notes and reminders"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes and reminders"
            />
            {query && (
              <button
                type="button"
                className="text-action"
                onClick={() => setQuery('')}
              >
                Clear
              </button>
            )}
          </label>
        </div>
      )}
      {ready && !online && (full || visible.length > 0) && (
        <p className="series-note">On this device only</p>
      )}
      {visible.map((entry) => {
        const due = entry.due_at ? new Date(entry.due_at) : null
        const late = !!due && due < now && !entry.done
        const ago = relativeTime(entry.created_at, now)
        const author =
          entry.created_by === me.id
            ? 'You'
            : (partners.find((p) => p.id === entry.created_by)?.name ??
              'Partner')
        return (
          <div
            key={entry.id}
            className="entry-row"
            data-kind={due ? 'reminder' : 'note'}
            data-done={entry.done || undefined}
          >
            {due && (
              <button
                className={'check-item' + (entry.done ? ' bought' : '')}
                disabled={!!saving}
                aria-label={(entry.done ? 'Reopen ' : 'Complete ') + entry.body}
                onClick={() => void toggle(entry)}
              >
                <span>{entry.done && <Icon name="check" size={14} />}</span>
              </button>
            )}
            <button onClick={() => setEditing(entry)}>
              <b>
                {entry.done ? (
                  <span
                    className="struck"
                    data-fresh={crossed === entry.id || undefined}
                  >
                    {entry.body}
                  </span>
                ) : (
                  entry.body
                )}
              </b>
              <small data-overdue={late || undefined}>
                {due ? (
                  entry.done ? (
                    'Done'
                  ) : (
                    <>
                      {late && 'Overdue'}
                      {late && <span className="entry-dot"> · </span>}
                      <span className="entry-due">
                        {toYmd(due) === toYmd(now)
                          ? 'Today'
                          : formatShortDayLabel(due)}
                        <span className="entry-dot"> · </span>
                        <span>
                          {formatClockTime(due.toTimeString().slice(0, 5))}
                        </span>
                      </span>
                    </>
                  )
                ) : (
                  <>
                    {entry === pinnedNote && (
                      <span className="entry-pin">
                        Pinned<span className="entry-dot"> · </span>
                      </span>
                    )}
                    <span className="entry-by">{author}</span>
                    {full ? ', ' + ago.replace('Just', 'just') : ' · ' + ago}
                  </>
                )}
              </small>
            </button>
          </div>
        )
      })}
      {!ready && (
        <p role="status" className="empty-line">
          Loading notes…
        </p>
      )}
      {full && ready && !visible.length && (
        <p className="empty-line">
          {!entries.length
            ? 'Leave a note or set a time for something you need to do.'
            : query.trim()
              ? 'No matching entries.'
              : filter === 'Done'
                ? 'No completed reminders.'
                : 'No ' + filter.toLowerCase() + ' yet.'}
        </p>
      )}
      {error && (
        <p className="notice error" role="alert">
          Couldn’t update this reminder. Check your connection and try again.
        </p>
      )}
      {active && (
        <EntryEditor
          date={now}
          reminder={!!active.due_at}
          entry={active}
          close={() => {
            setEditing(null)
            if (indexed) setParams({ screen: 'notes' }, { replace: true })
          }}
        />
      )}
    </section>
  )
}
