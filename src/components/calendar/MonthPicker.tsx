import { useState } from 'react'
import { inMonth } from '../../lib/calendarGrid'
import { dateFormat } from '../../lib/date'
import { Icon, Sheet, SheetClose } from '../Design'

const monthName = dateFormat({ month: 'long' })

/** A slip with the months of a year, for going further than the next page. */
export function MonthPicker({
  selected,
  onSelect,
  onClose,
}: {
  selected: Date
  onSelect: (date: Date) => void
  onClose: () => void
}) {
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
            {monthName(new Date(year, i, 1))}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
