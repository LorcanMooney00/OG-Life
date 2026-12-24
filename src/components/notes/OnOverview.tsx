import { Link } from 'react-router-dom'
import { useNow } from '../../hooks/useNow'
import { addressOf } from '../../lib/addresses'
import { pageForOverview } from '../../lib/notes/contents'
import { useNotes } from '../../lib/notes/useNotes'
import { ignoreSecondTap } from '../../lib/onePress'
import { Icon } from '../Design'
import { PlanText } from '../PlanLine'
import { useWho } from './useWho'

/** Notes on the Overview: what someone else wrote, or the page at the front. */
export function OnOverview() {
  const { notes, torn, news } = useNotes()
  const page = pageForOverview({ notes, torn, news }, useWho(), useNow())
  return (
    <section>
      <h2>
        <Link className="chapter" to={addressOf('notes')}>
          <span className="underlined">Notes</span>
          <small>{notes.length > (page ? 1 : 0) && 'View all'}</small>
          <Icon name="next" size={16} />
        </Link>
      </h2>
      {page && (
        <Link
          className="writing-line"
          data-news={page.look === 'news' || undefined}
          to={addressOf('notes', { entry: page.id })}
          onClick={ignoreSecondTap}
        >
          <PlanText note={page.under?.join('')}>{page.name.join('')}</PlanText>
        </Link>
      )}
    </section>
  )
}
