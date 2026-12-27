import { Link, type LinkProps } from 'react-router-dom'
import { toAccount } from '../lib/account/goingOn'
import { leftHere } from '../lib/guest/bringAlong'
import { isForgetful } from '../lib/guest/forgetful'
import { guestHere } from '../lib/guest/guest'
import { useSpace } from '../lib/space'
import { Icon } from './Design'

/** The last lines under the goals: what there is to do about OG Life itself. */
export function Offers() {
  const { hasAccount, partners, prefs } = useSpace()
  if (!hasAccount) return <ForGuest />
  const { books, hand, paper } = prefs
  // Settings is in the corner, so it is only here with something to offer. In the head of
  // a wide page it is in sight, and rows.css only leaves the first of these two there.
  const offer = !partners.length
    ? { at: '#partner', words: 'Invite a partner' }
    : !(books || hand || paper) && { at: '#notebooks', words: 'Make it yours' }
  return (
    offer && (
      <Offer to={'/app/settings' + offer.at} words={offer.words}>
        Settings
      </Offer>
    )
  )
}

function ForGuest() {
  const partner = toAccount('partner')
  // They made an account, and then the app was closed while they looked for our email.
  if (guestHere()?.email)
    return (
      <Offer
        to="/login"
        state={{ ...partner.state, create: false }}
        words="Sign in"
      >
        Email confirmed?
      </Offer>
    )
  return (
    <>
      {/* Also for whoever was asked to by their partner. */}
      <Offer {...partner} words="Connect with a partner">
        Plan together
      </Offer>
      {/* Nobody who has an account begins to write without it. */}
      {!leftHere().length ? (
        <Offer to="/login" words="Sign in">
          Have an account?
        </Offer>
      ) : (
        isForgetful() && (
          <Offer {...toAccount('keep')} words="Keep it safe">
            Only on this device
          </Offer>
        )
      )}
    </>
  )
}

function Offer({ words, children, ...link }: LinkProps & { words: string }) {
  return (
    <Link className="chapter" {...link}>
      {children}
      <small>{words}</small>
      <Icon name="next" size={16} />
    </Link>
  )
}
