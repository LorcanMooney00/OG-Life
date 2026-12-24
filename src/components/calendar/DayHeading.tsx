import { useSlide } from '../../hooks/useMotion'
import { formatLongDate, toYmd } from '../../lib/date'
import { useSpace } from '../../lib/space'
import { Icon } from '../Design'

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' })
const dayAndMonth = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'long',
})

/** The day that is open, said once, and the ribbon that marks it on the shelf. */
export function DayHeading({
  date,
  today,
  slides,
}: {
  date: Date
  today: string
  /** Not when the whole page turns with it. */
  slides: boolean
}) {
  const { prefs, customize } = useSpace()
  const key = toYmd(date)
  const marked = prefs.markedDay === key
  const label = marked ? 'Remove bookmark' : 'Bookmark this day on the shelf'
  const words = useSlide<HTMLHeadingElement>(slides ? Date.parse(key) : 0, 14)
  return (
    <div className="cal-detail-head" aria-live="polite">
      <h2 ref={words}>
        {key === today ? (
          <>
            Today, <span className="sr-only">{weekday.format(date)}, </span>
            {dayAndMonth.format(date)}
          </>
        ) : (
          formatLongDate(date)
        )}
      </h2>
      <button
        type="button"
        className="day-ribbon"
        aria-pressed={marked}
        title={label}
        aria-label={label}
        onClick={() => customize({ markedDay: marked ? '' : key })}
      >
        <Icon name="ribbon" size={23} />
      </button>
    </div>
  )
}
