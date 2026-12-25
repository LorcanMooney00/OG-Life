import { createRoot } from 'react-dom/client'
import { BrowserRouter, useLocation } from 'react-router-dom'
import '../../src/index.css'
import { AppHeader } from '../../src/components/AppHeader'
import { BookStage } from '../../src/components/BookStage'
import { bookAt } from '../../src/lib/addresses'
import { initAppearance } from '../../src/lib/appearance'
import { defaults, SpaceContext, type Space } from '../../src/lib/space'
import '../../src/notebook.css'
import '../../src/pen.css'
import '../../src/motion.css'
import { prepareLibrary, readyLibrary } from '../../src/scene/library'
import './look.css'
import { watchLooks } from './watch'

// The look between the shelf and the board, with the real shelf and header and a
// board to stand in for the Overview. It knows nobody and saves nothing.

const nothing = async () => {}
const space: Space = {
  me: { id: 'me', name: 'One' },
  partners: [{ id: 'other', name: 'Other' }],
  ...{ invites: [], activity: [], ready: true, online: true, error: '' },
  ...{ refresh: nothing, refreshActivity: nothing, prefs: defaults },
  ...{ customize: () => true, ticks: new Set<string>(), ticksShared: true },
  setTicked: () => {},
}

const papers = ['Today', 'This week', 'Shopping', 'Goals', 'Upcoming']

function Page() {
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

initAppearance()
if (!location.pathname.startsWith('/app')) history.replaceState({}, '', '/app')
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <SpaceContext value={space}>
      <BookStage>
        <Page />
      </BookStage>
    </SpaceContext>
  </BrowserRouter>,
)
watchLooks(document.querySelector('output')!)
void prepareLibrary().then(() => {
  Object.assign(window, { library: readyLibrary() })
})
