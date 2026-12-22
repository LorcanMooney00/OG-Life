import { useState, useRef, useEffect } from 'react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensors,
  useSensor,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useSpace } from '../lib/space'
import { addDays, parseYmd, toYmd } from '../lib/date'
import { mondayOf } from '../lib/calendarGrid'
import { createId } from '../lib/id'
import { haptic } from '../lib/haptics'
import {
  firstGoalDay,
  goalsOn,
  repeats,
  type Goal,
  type Book,
  type Rhythm,
} from '../lib/personalBook'
import { useDominantHorizontalSwipe } from '../hooks/useDominantHorizontalSwipe'
import { Icon, WeekStrip } from './Design'
import { TickMark } from './EventCheck'
import { TurningPage } from './TurningPage'
import './PersonalBook.css'

// Four strokes and one across, the way anyone counts on paper. Every other
// bundle is drawn a little differently, so a long day doesn't look stamped.
const bundles = [
  [
    'M4.7 4.4Q3.5 13 4.2 23.1',
    'M11.5 3Q12 12.6 10.8 22.4',
    'M18.3 4.7Q17.3 14 18.2 24',
    'M25.5 3.5Q25.4 12 24.3 22.7',
    'M1.3 19.3Q14 15 30 6.4',
  ],
  [
    'M4.1 3.4Q4.9 13 3.8 22.6',
    'M11.8 4.6Q10.6 14 11.2 23.8',
    'M18 3.2Q18.6 12 17.4 22.8',
    'M24.8 4.2Q24 13.6 25 23.4',
    'M1.6 20.4Q17 14.2 30.2 7.9',
  ],
]

function Tally({ done, total }: { done: number; total: number }) {
  // A long day is counted in smaller strokes, so it still fits on one line.
  const size = total > 10 ? 1.06 : 1.24
  return (
    <div
      className="measure tally"
      role="progressbar"
      aria-label="Goals complete"
      aria-valuenow={done}
      aria-valuemax={total}
    >
      {Array.from({ length: Math.ceil(total / 5) }, (_, b) => {
        const strokes = bundles[b % 2].slice(0, total - b * 5)
        const width = strokes.length === 5 ? 32 : strokes.length * 7 + 2
        return (
          <svg
            key={b}
            width={width * size}
            height={27 * size}
            viewBox={`0 0 ${width} 27`}
            aria-hidden="true"
          >
            {strokes.map((d, i) => (
              <g key={i} data-inked={b * 5 + i < done || undefined}>
                <path d={d} />
                <path d={d} pathLength="1" />
              </g>
            ))}
          </svg>
        )
      })}
    </div>
  )
}

function GoalLine({
  goal,
  day,
  fresh,
  update,
  erase,
  sortable,
}: {
  goal: Goal
  day: string
  /** Just written, so the words go down on the page as they would from a pen. */
  fresh: boolean
  update: (changes: Partial<Goal>) => void
  erase: () => void
  sortable: boolean
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: goal.id, disabled: !sortable })
  const checked = goal.done.includes(day)
  const [options, setOptions] = useState(false)
  return (
    <div
      ref={setNodeRef}
      className="goal-line"
      data-dragging={isDragging || undefined}
      data-fresh={fresh || undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div>
        <button
          className="event-check goal-tick"
          role="checkbox"
          aria-checked={checked}
          onClick={() => {
            update({
              done: checked
                ? goal.done.filter((d) => d !== day)
                : [...goal.done, day],
            })
            haptic(checked ? 'light' : 'success')
          }}
        >
          <TickMark />
          <span>
            <span className={checked ? 'goal-words struck' : 'goal-words'}>
              {goal.text}
            </span>
          </span>
        </button>
        {goal.repeat !== 'once' && (
          <div className="goal-repeat">
            {goal.until ? (
              <span>
                {repeats[goal.repeat]} · Ends{' '}
                {parseYmd(goal.until).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                })}
              </span>
            ) : (
              <>
                <button
                  aria-expanded={options}
                  onClick={() => setOptions(!options)}
                >
                  <Icon name="repeat" size={14} />
                  {repeats[goal.repeat]}
                </button>
                {options && (
                  <button onClick={() => update({ until: day })}>
                    Stop after this day
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
      <button
        className="goal-erase"
        aria-label={'Erase ' + goal.text}
        onClick={erase}
      >
        Erase
      </button>
      {sortable && (
        <button
          className="goal-grip"
          {...attributes}
          {...listeners}
          aria-label={'Reorder ' + goal.text}
        >
          <svg width="20" height="24" viewBox="0 0 20 24" aria-hidden="true">
            <path d="M10.2 3.4Q9.6 12 10 20.4M5.6 7.8Q8.4 5.8 10.3 3.1Q11.8 5.9 14.6 7.6M5.4 16.3Q8.3 18 10 20.8Q11.9 18 14.7 16.1" />
          </svg>
        </button>
      )}
    </div>
  )
}

function readBook(key: string): Book | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return { goals: [], order: {} }
    const book = JSON.parse(raw)
    return Array.isArray(book?.goals) && book.order ? book : null
  } catch {
    return null
  }
}

export function PersonalBook({
  date,
  today,
  select,
}: {
  date: Date
  today: Date
  select: (d: Date) => void
}) {
  const { me } = useSpace()
  const storageKey = 'og:personal:' + me.id
  const [saved, setSaved] = useState(() => readBook(storageKey))
  const [error, setError] = useState(false)
  const [undo, setUndo] = useState<Book | null>(null)
  const [drafts, setDrafts] = useState<
    Record<string, { text: string; repeat: Rhythm }>
  >({})
  const [fresh, setFresh] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const day = toYmd(date)
  const draft = drafts[day] ?? { text: '', repeat: 'once' }
  const firstDay = firstGoalDay(date, draft.repeat)
  const shift = (n: number) => select(addDays(date, n))
  const swipe = useDominantHorizontalSwipe({
    onSwipeLeft: () => shift(1),
    onSwipeRight: () => shift(-1),
  })
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === storageKey || e.key === null) {
        setSaved(readBook(storageKey))
        setUndo(null)
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [storageKey])
  if (!saved)
    return (
      <p role="alert">
        Personal pages couldn’t be read. Check your browser storage and reopen
        this book.
      </p>
    )
  const book = saved
  function save(next: Book, canUndo = false) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setSaved(next)
      setUndo(canUndo ? book : null)
      setError(false)
      return true
    } catch {
      setError(true)
      return false
    }
  }
  const goals = goalsOn(book, date)
  const done = goals.filter((goal) => goal.done.includes(day)).length
  const counts = new Map<string, number>()
  for (let i = 0; i < 7; i++) {
    const d = addDays(mondayOf(date), i)
    counts.set(toYmd(d), goalsOn(book, d).length)
  }
  const current = day === toYmd(today)
  const weekday = date.toLocaleDateString(undefined, { weekday: 'long' })
  const title = current
    ? 'Today'
    : day === toYmd(addDays(today, 1))
      ? 'Tomorrow'
      : day === toYmd(addDays(today, -1))
        ? 'Yesterday'
        : weekday
  const changeDraft = (changes: Partial<typeof draft>) =>
    setDrafts({ ...drafts, [day]: { ...draft, ...changes } })
  return (
    <div className="personal-book">
      <TurningPage page={Date.parse(day) / 86400000}>
        <div
          className="personal-page"
          {...swipe}
          onAnimationEnd={(e) => {
            if (e.animationName === 'goal-written') setFresh(undefined)
          }}
          onTouchStart={(e) => {
            if (
              !(e.target as Element).closest('.goal-grip,input,.goal-options')
            )
              swipe.onTouchStart(e)
          }}
        >
          <div className="personal-heading">
            <div>
              <h1>{title}</h1>
              <p>
                {date.toLocaleDateString(undefined, {
                  weekday: current ? 'long' : undefined,
                  day: 'numeric',
                  month: 'long',
                  year:
                    date.getFullYear() !== today.getFullYear()
                      ? 'numeric'
                      : undefined,
                })}
              </p>
            </div>
            <div>
              <button aria-label="Previous day" onClick={() => shift(-1)}>
                <Icon name="prev" />
              </button>
              {!current && <button onClick={() => select(today)}>Today</button>}
              <button aria-label="Next day" onClick={() => shift(1)}>
                <Icon name="next" />
              </button>
            </div>
          </div>
          <WeekStrip
            unit="goal"
            date={date}
            counts={counts}
            onSelect={select}
          />
          <div className="chapter">
            <h2>For the day</h2>
            {goals.length > 0 && (
              <Tally key={day} done={done} total={goals.length} />
            )}
            <small aria-live="polite">
              {goals.length ? done + ' of ' + goals.length : 'Nothing yet'}
            </small>
          </div>
          {error && (
            <p role="alert">Couldn’t save. Check the storage on this device.</p>
          )}
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (!over || active.id === over.id) return
              const ids = goals.map((g) => g.id)
              save({
                ...book,
                order: {
                  ...book.order,
                  [day]: arrayMove(
                    ids,
                    ids.indexOf(String(active.id)),
                    ids.indexOf(String(over.id)),
                  ),
                },
              })
            }}
          >
            <SortableContext
              items={goals}
              strategy={verticalListSortingStrategy}
            >
              {goals.map((goal) => (
                <GoalLine
                  key={day + goal.id}
                  goal={goal}
                  fresh={goal.id === fresh}
                  sortable={goals.length > 1}
                  day={day}
                  update={(changes) =>
                    save(
                      {
                        ...book,
                        goals: book.goals.map((g) =>
                          g === goal ? { ...goal, ...changes } : g,
                        ),
                      },
                      !!changes.until,
                    )
                  }
                  erase={() =>
                    save(
                      {
                        ...book,
                        goals:
                          goal.repeat === 'once'
                            ? book.goals.filter((g) => g !== goal)
                            : book.goals.map((g) =>
                                g === goal
                                  ? { ...g, skipped: [...g.skipped, day] }
                                  : g,
                              ),
                      },
                      true,
                    )
                  }
                />
              ))}
            </SortableContext>
          </DndContext>
          {undo && (
            <button className="ink-link" onClick={() => save(undo)}>
              Undo last change
            </button>
          )}
          <form
            className="goal-draft"
            onSubmit={(e) => {
              e.preventDefault()
              const text = draft.text.trim()
              if (!text) return
              const goal: Goal = {
                id: createId(),
                text,
                start: toYmd(firstDay),
                repeat: draft.repeat,
                done: [],
                skipped: [],
              }
              if (save({ ...book, goals: [...book.goals, goal] })) {
                changeDraft({ text: '', repeat: 'once' })
                setFresh(goal.id)
                if (toYmd(firstDay) !== day) select(firstDay)
                else input.current?.focus()
                haptic()
              }
            }}
          >
            <div>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M3.6 5.1 19.5 4.4 20 20.1 4.1 20.6Z" />
              </svg>
              <input
                ref={input}
                data-add-here=""
                aria-label="New goal"
                placeholder={
                  'Add something for ' + (current ? 'today' : weekday)
                }
                autoComplete="off"
                maxLength={240}
                value={draft.text}
                onChange={(e) => changeDraft({ text: e.target.value })}
              />
              <button aria-label="Add goal" disabled={!draft.text.trim()}>
                Add
              </button>
            </div>
            <fieldset className="goal-options">
              <legend className="sr-only">Repeat goal</legend>
              {(Object.keys(repeats) as Rhythm[]).map((repeat) => (
                <label key={repeat}>
                  <input
                    type="radio"
                    name="goal-repeat"
                    value={repeat}
                    checked={draft.repeat === repeat}
                    onChange={() => {
                      changeDraft({ repeat })
                      haptic()
                    }}
                  />
                  <span>
                    {repeats[repeat]}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 80 36"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M19 5.6Q42 .9 62 5Q79.4 9.2 77.8 19.4Q75.6 32 43 33.8Q7 34.9 2.8 20.6Q.6 7.6 27 3.8Q37 2.3 48 2.9"
                        pathLength="1"
                      />
                    </svg>
                  </span>
                </label>
              ))}
            </fieldset>
            {toYmd(firstDay) !== day && (
              <p className="goal-start" role="status">
                Starts{' '}
                {firstDay.toLocaleDateString(undefined, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })}
              </p>
            )}
          </form>
          <p className="personal-local">
            <Icon name="lock" size={15} />
            Only on this device · Not shared
          </p>
        </div>
      </TurningPage>
    </div>
  )
}
