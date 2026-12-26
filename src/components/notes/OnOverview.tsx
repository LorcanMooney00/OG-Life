import { Link } from 'react-router-dom'
import { useNow } from '../../hooks/useNow'
import { addressOf } from '../../lib/addresses'
import { pagesForOverview } from '../../lib/notes/contents'
import { useNotes } from '../../lib/notes/useNotes'
import { ignoreSecondTap } from '../../lib/onePress'
import { Icon } from '../Design'
import { PlanText } from '../PlanLine'
import { useWho } from './useWho'

/** Notes on the Overview: what someone else wrote, and the pages at the front. */
export function OnOverview() {
  const { notes, torn, news } = useNotes()
  const pages = pagesForOverview({ notes, torn, news }, useWho(), useNow())
  if (!pages.length) return null
  return (
    <section>
      <h2>
        <Link className="chapter" to={addressOf('notes')}>
          <span className="underlined">Notes</span>
          <small>{notes.length > pages.length && 'View all'}</small>
          <Icon name="next" size={16} />
        </Link>
      </h2>
      {pages.map(({ id, look, name, under }) => (
        <Link
          key={id}
          className="writing-line"
          data-news={look === 'news' || undefined}
          to={addressOf('notes', { entry: id })}
          onClick={ignoreSecondTap}
        >
          <PlanText note={under?.join('')}>{name.join('')}</PlanText>
        </Link>
      ))}
    </section>
  )
}
