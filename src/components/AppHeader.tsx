import { useSlidingPill } from '../hooks/useMotion'
import { Link } from 'react-router-dom'
import { useSpace } from '../lib/space'
import { Brand, Icon } from './Design'

export type Screen = 'home' | 'calendar' | 'shopping'

export function AppHeader({
  screen,
  name,
  onAdd,
}: {
  screen: Screen | 'settings'
  name: string
  onAdd?: () => void
}) {
  const { me, invites } = useSpace()
  const dock = useSlidingPill<HTMLElement>(screen)
  const links = (['home', 'calendar', 'shopping'] as const).map((tab) => (
    <Link
      key={tab}
      to={tab === 'home' ? '/app' : '/app?screen=' + tab}
      aria-current={screen === tab ? 'page' : undefined}
    >
      <Icon name={tab} size={19} />
      <span>
        {tab === 'home' ? 'Home' : tab === 'shopping' ? 'Shopping' : 'Calendar'}
      </span>
    </Link>
  ))
  return (
    <header className="app-bar">
      <div className="app-bar-inner">
        <Link to="/app" aria-label="OG Life home">
          <Brand />
        </Link>
        <nav ref={dock} className="dock" aria-label="Main navigation">
          {links}
          {onAdd ? (
            <button
              className="universal-add"
              aria-label="Quick add"
              aria-haspopup="dialog"
              onClick={onAdd}
            >
              <Icon name="plus" size={26} />
            </button>
          ) : (
            <Link
              className="universal-add"
              aria-label="Quick add"
              to="/app?add=1"
            >
              <Icon name="plus" size={26} />
            </Link>
          )}
        </nav>
        <Link
          to="/app/settings"
          className="account-link"
          aria-label="Account settings"
          aria-current={screen === 'settings' ? 'page' : undefined}
        >
          <span className="avatar">
            {me.avatar ? (
              <img src={me.avatar} alt="" />
            ) : (
              name.trim().charAt(0).toUpperCase() || (
                <Icon name="person" size={16} />
              )
            )}
          </span>
          <span>Account</span>
          {invites.some((i) => i.incoming) && (
            <span className="invite-dot" aria-label="Pending invitation" />
          )}
        </Link>
      </div>
    </header>
  )
}
