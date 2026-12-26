import { Link } from 'react-router-dom'
import { weekNumber } from '../../lib/calendarGrid'
import { useSpace } from '../../lib/space'
import { FullscreenShortcut } from '../FullscreenShortcut'

/** The head of the page where it hangs on the wall over the board, as on a phone. */
export function WallHead({ today }: { today: Date }) {
  const { title } = useSpace().prefs
  return (
    <header className="running-head">
      <Link to="/app" aria-label="OG Life overview">
        {title.trim() || 'OG Life'}
      </Link>
      <span className="folio">{'Week ' + weekNumber(today)}</span>
      <FullscreenShortcut />
    </header>
  )
}
