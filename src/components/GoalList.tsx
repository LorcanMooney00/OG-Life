import { useState } from 'react'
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
import { addDays, parseYmd, toYmd } from '../lib/date'
import { createId } from '../lib/id'
import { haptic } from '../lib/haptics'
import {
  firstGoalDay,
  goalsOn,
  moveTo,
  rhythms,
  type Goal,
  type Goals,
  type Rhythm,
  type Unit,
} from '../lib/personalBook'
import { Icon } from './Design'
import { TickMark } from './EventCheck'
import { Leftovers } from './Leftovers'
import { Count, Tally } from './Tally'
import { WritingLine } from './WritingLine'

function GoalLine({
  goal,
  unit,
  page,
  fresh,
  update,
  erase,
  sortable,
}: {
  goal: Goal
  unit: Unit
  page: string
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
  const checked = goal.done.includes(page)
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
                ? goal.done.filter((d) => d !== page)
                : [...goal.done, page],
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
                {rhythms[goal.repeat]} · Ends{' '}
                {addDays(
                  parseYmd(goal.until),
                  unit === 'week' ? 6 : 0,
                ).toLocaleDateString(undefined, {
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
                  {rhythms[goal.repeat]}
                </button>
                {options && (
                  <button onClick={() => update({ until: page })}>
                    Stop after this {unit}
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

/** What there is to do that day, or some time that week, and room for more. */
export function GoalList<R extends Rhythm>({
  unit,
  heading,
  date,
  list,
  left = [],
  choices,
  prompt,
  save,
  select,
}: {
  unit: Unit
  heading: string
  /** The day, or the Monday of the week. */
  date: Date
  list: Goals
  /** What earlier pages ended without, offered on this one. */
  left?: Goal[]
  choices: Record<R, string>
  prompt: string
  /** Returns false when it could not be saved. */
  save: (list: Goals) => boolean
  select: (date: Date) => void
}) {
  const [fresh, setFresh] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  // Offered until this list changes again, whether here or in another tab.
  const [undo, setUndo] = useState<{ was: Goals; now: Goals }>()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Firefox puts a goal back if it is dropped while the page still glides.
      scrollBehavior: 'auto',
    }),
  )
  const page = toYmd(date)
  const goals = goalsOn(list, date)
  const done = goals.filter((goal) => goal.done.includes(page)).length
  function change(next: Goals, canUndo = false) {
    const saved = save(next)
    setFailed(!saved)
    if (saved && canUndo) setUndo({ was: list, now: next })
    return saved
  }
  const update = (goal: Goal, changes: Partial<Goal>, canUndo = false) =>
    change(
      {
        ...list,
        goals: list.goals.map((g) => (g === goal ? { ...g, ...changes } : g)),
      },
      canUndo,
    )
  return (
    <section
      className="goal-list"
      onAnimationEnd={(e) => {
        if (e.animationName === 'goal-written') setFresh([])
      }}
    >
      <div className="chapter" key={page}>
        <h2>{heading}</h2>
        {goals.length > 0 ? (
          <>
            <Tally
              done={done}
              total={goals.length}
              label={unit === 'day' ? 'Goals complete' : 'Week goals complete'}
            />
            <Count done={done} total={goals.length} />
          </>
        ) : (
          <small>Nothing yet</small>
        )}
      </div>
      {failed && (
        <p role="alert">Couldn’t save. Check the storage on this device.</p>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={({ active, over }) => {
          if (!over || active.id === over.id) return
          const ids = goals.map((g) => g.id)
          change({
            ...list,
            order: {
              ...list.order,
              [page]: arrayMove(
                ids,
                ids.indexOf(String(active.id)),
                ids.indexOf(String(over.id)),
              ),
            },
          })
        }}
      >
        <SortableContext items={goals} strategy={verticalListSortingStrategy}>
          {goals.map((goal) => (
            <GoalLine
              key={page + goal.id}
              goal={goal}
              unit={unit}
              page={page}
              fresh={fresh.includes(goal.id)}
              sortable={goals.length > 1}
              update={(changes) => update(goal, changes, !!changes.until)}
              erase={() =>
                goal.repeat === 'once'
                  ? change(
                      { ...list, goals: list.goals.filter((g) => g !== goal) },
                      true,
                    )
                  : update(goal, { skipped: [...goal.skipped, page] }, true)
              }
            />
          ))}
        </SortableContext>
      </DndContext>
      <Leftovers
        count={left.length}
        onShow={() => select(addDays(date, -7))}
        onMove={() => {
          if (change(moveTo(list, left, date), true))
            setFresh(left.map((goal) => goal.id))
        }}
      />
      {undo && undo.now === list && (
        <button className="ink-link" onClick={() => change(undo.was)}>
          Undo last change
        </button>
      )}
      <WritingLine
        data-add-here={unit === 'day' ? '' : undefined}
        page={page}
        noun={unit === 'day' ? 'goal' : 'week goal'}
        placeholder={prompt}
        choices={choices}
        note={(repeat) => {
          const first = firstGoalDay(date, repeat)
          return (
            toYmd(first) !== page &&
            'Starts ' +
              first.toLocaleDateString(undefined, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })
          )
        }}
        onWrite={(text, repeat) => {
          const first = firstGoalDay(date, repeat)
          const goal: Goal = {
            id: createId(),
            text,
            start: toYmd(first),
            repeat,
            done: [],
            skipped: [],
          }
          if (!change({ ...list, goals: [...list.goals, goal] })) return false
          setFresh([goal.id])
          if (goal.start !== page) select(first)
        }}
      />
    </section>
  )
}
