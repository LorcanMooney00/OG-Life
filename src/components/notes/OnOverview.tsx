import { Link } from 'react-router-dom'
import { useNow } from '../../hooks/useNow'
import { addressOf } from '../../lib/addresses'
import { pageForOverview } from '../../lib/notes/contents'
import { useNotes } from '../../lib/notes/useNotes'
import { ignoreSecondTap } from '../../lib/onePress'
import { Flag } from '../board/Flag'
import { Icon } from '../Design'
import { PlanText } from '../PlanLine'
import { useWho } from './useWho'

/** Notes on the Overview: what someone else wrote, or the page at the front. */
export function OnOverview() {
  const { notes, torn, news } = useNotes()
  const page = pageForOverview({ notes, torn, news }, useWho(), useNow())
  if (!page) return null
  const isNews = page.look === 'news'
  return (
    <>
      <Flag to="up" isNews={isNews}>
        Notes
      </Flag>
      <section>
        <Flag to="left" isNews={isNews}>
          Notes
        </Flag>
        <h2>
          <Link className="chapter" to={addressOf('notes')}>
            <span className="underlined">Notes</span>
            <small>{notes.length > 1 && 'View all'}</small>
            <Icon name="next" size={16} />
          </Link>
        </h2>
        <Link
          className="writing-line"
          data-news={isNews || undefined}
          to={addressOf('notes', { entry: page.id })}
          onClick={ignoreSecondTap}
        >
          <PlanText note={page.under?.join('')}>{page.name.join('')}</PlanText>
        </Link>
      </section>
    </>
  )
}
