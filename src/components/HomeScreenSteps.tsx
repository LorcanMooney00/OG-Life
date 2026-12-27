import { useSpace } from '../lib/space'
import { StartsEmpty } from './account/StartsEmpty'

/** How to get as close to full screen as an iPhone allows. */
export function HomeScreenSteps() {
  const { hasAccount } = useSpace()
  return (
    <div className="home-screen-steps">
      <p>
        An iPhone doesn’t let websites go full screen. Added to your Home
        Screen, OG Life opens on its own, without the browser’s bars.
      </p>
      {/* Before the steps, as they end in there. */}
      <StartsEmpty />
      <ol>
        <li>
          Tap Share, the square with an arrow. If you can’t see it, tap the
          three dots first.
        </li>
        <li>Scroll down and tap Add to Home Screen.</li>
        <li>If you see Open as Web App, leave it on. Then tap Add.</li>
        <li>
          Open OG Life from its new icon{hasAccount && ', and sign in there'}.
        </li>
      </ol>
      <p>
        The clock and battery stay at the top.
        {hasAccount &&
          ' Notifications on an iPhone only work from the Home Screen too.'}
      </p>
    </div>
  )
}
