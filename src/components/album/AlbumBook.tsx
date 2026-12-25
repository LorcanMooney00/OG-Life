import { useMemo } from 'react'
import { useTurnBySwipe } from '../../hooks/useTurnBySwipe'
import { subjectsOn } from '../../lib/bricks/album'
import type { Week } from '../../lib/bricks/pictures'
import { mondayOf } from '../../lib/calendarGrid'
import { addDays, dateFormat, formatLongDate, parseYmd } from '../../lib/date'
import type { Goal } from '../../lib/goals'
import { weekDates } from '../../lib/weekPlans'
import { Icon } from '../Design'
import { TurningPage } from '../TurningPage'
import { AlbumPhoto } from './AlbumPhoto'
import { useAlbum } from './useAlbum'
import '../../books/album.css'

const monthName = dateFormat({ month: 'long', year: 'numeric' })

function WeekPhoto({ subject }: { subject: { week: Week } }) {
  const dates = weekDates(parseYmd(subject.week.lake.page))
  return (
    <AlbumPhoto subject={subject} about={'What you built, ' + dates}>
      {dates}
    </AlbumPhoto>
  )
}

/** The picture album: a page for every month, with what was built in it. */
export function AlbumBook({
  goals,
  ready,
  month,
  today,
  turnTo,
}: {
  goals: Goal[]
  ready: boolean
  /** The month it is open on, as in "2026-12". The newest one if there is none. */
  month: string | null
  today: Date
  turnTo: (month: string) => void
}) {
  const { pages, stone } = useAlbum(goals)
  const asked = pages.findIndex((page) => page.month.slice(0, 7) === month)
  const at = asked < 0 ? pages.length - 1 : asked
  const page = pages.at(at)
  const photos = useMemo(() => page && subjectsOn(page, stone), [page, stone])
  const turn = (step: number) => {
    const next = pages[at + step]
    if (next) turnTo(next.month.slice(0, 7))
  }
  const swipe = useTurnBySwipe(turn)
  const first = page ? parseYmd(page.month) : today
  return (
    <div className="album" {...swipe}>
      <TurningPage page={first.getFullYear() * 12 + first.getMonth()}>
        <div className="album-heading">
          <h1>{monthName(first)}</h1>
          <div>
            {pages[at - 1] && (
              <button aria-label="Previous month" onClick={() => turn(-1)}>
                <Icon name="prev" />
              </button>
            )}
            {pages[at + 1] && (
              <button aria-label="Next month" onClick={() => turn(1)}>
                <Icon name="next" />
              </button>
            )}
          </div>
        </div>
        {photos ? (
          <div className="album-photos">
            {photos.map((subject) =>
              'own' in subject ? (
                <AlbumPhoto
                  key="own"
                  subject={subject}
                  about={'Your own picture of ' + monthName(first)}
                >
                  Your own
                  <small>Only you see this one</small>
                </AlbumPhoto>
              ) : (
                <WeekPhoto key={subject.week.lake.page} subject={subject} />
              ),
            )}
          </div>
        ) : (
          ready && (
            <p className="album-empty">
              <span>
                This week’s picture goes in here on{' '}
                {formatLongDate(addDays(mondayOf(today), 7))}
              </span>
            </p>
          )
        )}
      </TurningPage>
    </div>
  )
}
