/** How to get as close to full screen as an iPhone allows. */
export function HomeScreenSteps() {
  return (
    <div className="home-screen-steps">
      <p>
        An iPhone doesn’t let websites go full screen. Added to your Home
        Screen, OG Life opens on its own, without the browser’s bars.
      </p>
      <ol>
        <li>
          Tap Share, the square with an arrow. If you can’t see it, tap the
          three dots first.
        </li>
        <li>Scroll down and tap Add to Home Screen.</li>
        <li>If you see Open as Web App, leave it on. Then tap Add.</li>
        <li>Open OG Life from its new icon, and sign in if it asks.</li>
      </ol>
      <p>
        The clock and battery stay at the top. Notifications on an iPhone only
        work from the Home Screen too.
      </p>
    </div>
  )
}
