import { useMemo } from 'react'
import { useTurnBySwipe } from '../../hooks/useTurnBySwipe'
import { subjectsOn } from '../../lib/bricks/album'
import type { Week } from '../../lib/bricks/pictures'
import { dateFormat, parseYmd } from '../../lib/date'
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
      {/* It stays where it is, so that the arrows are under a thumb all along. */}
      <div className="album-heading">
        <h1>{monthName(first)}</h1>
        <div>
          {pages.length > 1 &&
            ([-1, 1] as const).map((step) => (
              <button
                key={step}
                aria-label={step < 0 ? 'Previous month' : 'Next month'}
                aria-disabled={!pages[at + step]}
                onClick={() => turn(step)}
              >
                <Icon name={step < 0 ? 'prev' : 'next'} />
              </button>
            ))}
        </div>
      </div>
      <TurningPage page={first.getFullYear() * 12 + first.getMonth()}>
        {photos ? (
          <div className="album-photos">
            {photos.map((subject) =>
              'own' in subject ? (
                <AlbumPhoto
                  // A month can begin on a Monday, like a week.
                  key={'own ' + subject.own.page}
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
              The first week you build goes in here when it is over
            </p>
          )
        )}
      </TurningPage>
    </div>
  )
}
