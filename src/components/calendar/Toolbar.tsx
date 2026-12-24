import { useState } from 'react'
import { dateFormat } from '../../lib/date'
import { Icon } from '../Design'
import { MonthPicker } from './MonthPicker'

const monthName = dateFormat({ month: 'long' })

/**
 * The top of a page that can be turned: the month it is in, which opens a slip
 * for going further, and the way back and on.
 */
export function Toolbar({
  date,
  turns,
  onTurn,
  onOpen,
  children,
}: {
  date: Date
  /** What one page holds. */
  turns: 'week' | 'month'
  onTurn: (step: number) => void
  onOpen: (date: Date) => void
  children?: React.ReactNode
}) {
  const [jump, setJump] = useState(false)
  return (
    <div className="cal-toolbar">
      <h1 aria-live="polite">
        <button
          className="cal-jump"
          aria-haspopup="dialog"
          title="Jump to month"
          onClick={() => setJump(true)}
        >
          {monthName(date)} <span>{date.getFullYear()}</span>
          <Icon name="down" size={18} />
        </button>
      </h1>
      <div className="cal-nav">
        <button aria-label={'Previous ' + turns} onClick={() => onTurn(-1)}>
          <Icon name="prev" />
        </button>
        <button onClick={() => onOpen(new Date())}>Today</button>
        <button aria-label={'Next ' + turns} onClick={() => onTurn(1)}>
          <Icon name="next" />
        </button>
      </div>
      {children}
      {jump && (
        <MonthPicker
          selected={date}
          onSelect={onOpen}
          onClose={() => setJump(false)}
        />
      )}
    </div>
  )
}

/** On wide screens. Phones have a corner of the page for it. */
export function AddEvent({
  ready,
  corner,
  onAdd,
}: {
  ready: boolean
  /** The corner of the page does the same as this. */
  corner?: boolean
  onAdd: () => void
}) {
  return (
    <button
      className="primary cal-add"
      data-add-here={corner ? '' : undefined}
      disabled={!ready}
      onClick={onAdd}
      aria-label="Add event"
    >
      <Icon name="plus" size={19} />
      <span>Add event</span>
    </button>
  )
}

export function Loading({ failed }: { failed: boolean }) {
  return (
    <p className="cal-status" role="status">
      {failed ? 'Your plans couldn’t be loaded.' : 'Loading events…'}
    </p>
  )
}
