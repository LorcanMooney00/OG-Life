import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { addressOf } from '../lib/addresses'
import { mondayOf } from '../lib/calendarGrid'
import { toYmd } from '../lib/date'
import type { Goal } from '../lib/goals'
import { openKeyboard } from '../lib/keyboard'
import type { Reminder } from '../lib/reminders'
import { weekName } from '../lib/weekPlans'
import type { CalendarEvent, ShoppingItem } from '../types'
import { Icon, Sheet, SheetClose } from './Design'
import { EventSheet } from './EventSheet'
import { GoalSheet } from './goals/GoalSheet'
import { ShopLine } from './shopping/ShopLine'

export type Action =
  'menu' | 'event' | 'todo' | 'goal' | 'shopping' | 'reminder'
const options = [
  ['event', 'calendar', 'Calendar event'],
  ['todo', 'check', 'To-do for '],
  ['goal', 'ribbon', 'Goal'],
  ['shopping', 'shopping', 'Shopping'],
  ['reminder', 'bell', 'Reminder'],
  ['note', 'note', 'Note'],
] as const

export function QuickAdd({
  action,
  setAction,
  date,
  addEvent,
  addReminder,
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
  addReminder: (reminder: Reminder) => void
  addGoal: (goal: Goal) => void
  items: ShoppingItem[]
  shoppingChange: (items: ShoppingItem[]) => void
  /** The half-written words on the line for shopping. */
  jotted: [string, (text: string) => void]
  calendarReady: boolean
  shoppingReady: boolean
  goalsReady: boolean
}) {
  const navigate = useNavigate()
  const isReady = {
    event: calendarReady,
    todo: calendarReady,
    goal: goalsReady,
    shopping: shoppingReady,
    // On its form it can still become an event.
    reminder: calendarReady,
    note: true,
  }
  const close = () => setAction(null)
  function writeNote() {
    // Nothing behind this slip can be written on until it is gone.
    flushSync(close)
    openKeyboard()
    navigate(addressOf('notes', { entry: 'new' }))
  }
  if (action === 'event' || action === 'reminder' || action === 'todo') {
    const forWeek = action === 'todo'
    return (
      <EventSheet
        date={toYmd(forWeek ? mondayOf(date) : date)}
        forWeek={forWeek}
        reminder={action === 'reminder'}
        onSave={addEvent}
        onRemind={forWeek ? undefined : addReminder}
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
  return (
    <Sheet title="Add" onClose={close}>
      <div className="sheet-heading">
        <h2>What would you like to add?</h2>
        <SheetClose>Cancel</SheetClose>
      </div>
      <div className="add-options">
        {options.map(([kind, icon, label]) => (
          <button
            key={kind}
            disabled={!isReady[kind]}
            onClick={() => (kind === 'note' ? writeNote() : setAction(kind))}
          >
            <span className="icon-tile">
              <Icon name={icon} size={22} />
            </span>
            <span className="add-name">
              {label}
              {kind === 'todo' && weekName(date, new Date())}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
