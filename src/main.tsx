import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import { addressNow } from './lib/addresses'
import { initAppearance } from './lib/appearance'
import { showNewVersion } from './lib/newVersion'
import App from './App.tsx'
import { unpackEarly } from './components/board/stillPictures'
import { ErrorBoundary } from './components/ErrorBoundary'
import { InstallPromptProvider } from './contexts/InstallPromptProvider'
import { AuthProvider } from './contexts/AuthProvider'
import { isRich } from './scene/light/rich'
import './notebook.css'
import './pen.css'
import './books/overview.css'
import './books/overview-goals.css'
import './books/goals-writing.css'
import './books/calendar.css'
import './books/shopping.css'
import './books/notes.css'
import './books/goals.css'
import './books/reminders.css'
import './books/settings.css'
import './books/board.css'
import './motion.css'

initAppearance()
if (isRich) document.documentElement.dataset.rich = ''
showNewVersion()

// Settled before anything is drawn, so that no other book opens first, and no empty page
// from which the router goes on by itself. Going back may lead to an address from before
// an update, and this hears of it first.
function settleAddress() {
  const { pathname, search, hash } = location
  const address = addressNow(search)
  // Behind the # is what signs somebody in who comes from an email.
  if (['/', '/app'].includes(pathname) && address !== pathname + search)
    history.replaceState(history.state, '', address + hash)
}
settleAddress()
window.addEventListener('popstate', settleAddress)
unpackEarly()

createRoot(document.getElementById('root')!).render(
  <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <StrictMode>
      <ErrorBoundary>
        <AuthProvider>
          <InstallPromptProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </InstallPromptProvider>
        </AuthProvider>
      </ErrorBoundary>
    </StrictMode>
  </div>,
)
