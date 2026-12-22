import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import { initFullscreen } from './lib/fullscreen'
import { initAppearance } from './lib/appearance'
import App from './App.tsx'
import { InstallPromptProvider } from './contexts/InstallPromptProvider'
import { AuthProvider } from './contexts/AuthProvider'
import './notebook.css'
import './motion.css'

initAppearance()
initFullscreen()

createRoot(document.getElementById('root')!).render(
  <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <StrictMode>
      <AuthProvider>
        <InstallPromptProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </InstallPromptProvider>
      </AuthProvider>
    </StrictMode>
  </div>,
)
