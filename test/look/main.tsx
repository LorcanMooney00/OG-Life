import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../../src/index.css'
import { BookStage } from '../../src/components/BookStage'
import { initAppearance } from '../../src/lib/appearance'
import { defaults, SpaceContext, type Space } from '../../src/lib/space'
import '../../src/notebook.css'
import '../../src/pen.css'
import '../../src/books/board.css'
import '../../src/motion.css'
import { prepareLibrary, readyLibrary } from '../../src/scene/library'
import './look.css'
import { Page } from './Page'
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
