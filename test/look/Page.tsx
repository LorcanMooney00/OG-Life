import { useLocation } from 'react-router-dom'
import { AppHeader } from '../../src/components/AppHeader'
import { bookAt } from '../../src/lib/addresses'

const papers = ['Today', 'This week', 'Shopping', 'Goals', 'Upcoming']

/** The page that an address opens, with next to nothing on it. */
export function Page() {
  const { pathname, search } = useLocation()
  const screen = pathname.endsWith('/settings') ? 'settings' : bookAt(search)
  return (
    <div className="app-frame">
      <AppHeader key={screen} screen={screen} onAdd={() => {}} />
      <main className="app-scroll">
        <div className="workspace">
          {screen === 'home' ? (
            <div className="stand-in">
              {papers.map((name) => (
                <section key={name}>
                  <h2>{name}</h2>
                  <p>Dentist at 15:30</p>
                  <p>Water the plants</p>
                </section>
              ))}
            </div>
          ) : (
            <h1>{screen}</h1>
          )}
        </div>
      </main>
    </div>
  )
}
