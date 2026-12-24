import { Link } from 'react-router-dom'
import { addressOf } from '../../lib/addresses'
import { Icon } from '../Design'

/** A stand-in, until the newest pages of the Notes book are shown here. */
export function OnOverview() {
  return (
    <section>
      <h2>
        <Link className="chapter" to={addressOf('notes')}>
          <span className="underlined">Notes</span>
          <small>View all</small>
          <Icon name="next" size={16} />
        </Link>
      </h2>
    </section>
  )
}
