import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  display,
  iphoneOnly,
  nativeDisplay,
  observeFullscreen,
  onHomeScreen,
  setBrowserFullscreen,
} from '../lib/fullscreen'
import { AccountForPartner } from '../components/account/AccountForPartner'
import { AlertsNeedAccount } from '../components/account/AlertsNeedAccount'
import { StartsEmpty } from '../components/account/StartsEmpty'
import { AppearancePicker } from '../components/AppearancePicker'
import { AppHeader } from '../components/AppHeader'
import { useInstallPrompt } from '../contexts/InstallPromptContext'
import { useAuth } from '../lib/auth'
import { useSpace } from '../lib/space'
import { Partners, Customize } from '../components/Personalize'
import { HomeScreenSteps } from '../components/HomeScreenSteps'
import { NotebookStudio } from '../components/NotebookStudio'
import { NotificationSettings } from '../components/NotificationSettings'
import { ProfileSettings } from '../components/ProfileSettings'
import { SignOut } from '../components/SignOut'

function fullScreenHint() {
  if (nativeDisplay)
    return 'OG Life hides the system bars. Swipe from the edge to see them for a moment.'
  if (!/Android/.test(navigator.userAgent))
    return 'Fills the screen until you leave it. Your browser shows a short message each time.'
  if (matchMedia('(display-mode: standalone)').matches)
    return 'Your phone will soon update this copy to open full screen by itself. To have that now, remove OG Life from your phone and install it again. Until then, your browser shows a short message each time.'
  return 'Your browser shows a short message each time. Install OG Life to have it open full screen by itself.'
}

function FullScreenSetting() {
  const [active, setActive] = useState(() => !!document.fullscreenElement)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(nativeDisplay)

  useEffect(() => {
    if (nativeDisplay) {
      display
        .getMode()
        .then(({ enabled }) => setActive(enabled))
        .catch(() => setFailed(true))
        .finally(() => setBusy(false))
      return
    }
    return observeFullscreen(() => setActive(!!document.fullscreenElement))
  }, [])

  if (iphoneOnly)
    return (
      <section className="panel settings-card">
        <h2>Full screen</h2>
        {onHomeScreen ? (
          <p>
            OG Life is open from your Home Screen, which is as full as an iPhone
            allows. The clock and battery always stay at the top.
          </p>
        ) : (
          <HomeScreenSteps />
        )}
      </section>
    )
  if (
    !nativeDisplay &&
    (!document.fullscreenEnabled ||
      (!active && matchMedia('(display-mode: fullscreen)').matches))
  )
    return null

  async function toggle(enabled: boolean) {
    setFailed(false)
    setBusy(true)
    try {
      if (nativeDisplay) {
        await display.setMode({ enabled })
        setActive(enabled)
      } else {
        await setBrowserFullscreen(enabled)
        setActive(!!document.fullscreenElement)
      }
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel settings-card">
      <h2>Full screen</h2>
      <p>{fullScreenHint()}</p>
      <button
        type="button"
        className="secondary"
        disabled={busy}
        onClick={() => void toggle(!active)}
      >
        {active ? 'Turn off full screen' : 'Turn on full screen'}
      </button>
      {failed && (
        <p role="alert">Couldn’t switch display modes on this device.</p>
      )}
    </section>
  )
}

const sections = [
  ['profile', 'Profile'],
  ['partner', 'Partner'],
  ['notebooks', 'Notebooks'],
  ['overview', 'Overview page'],
  ['appearance', 'Appearance'],
  ['notifications', 'Notifications'],
] as const

export default function SettingsPage() {
  const { hash, search, key } = useLocation()
  useEffect(() => {
    // A link from an email has it behind the `?`, and something else behind the #.
    const [section] = [hash, search]
      .map((place) => document.getElementById(place.slice(1)))
      .filter(Boolean)
    section?.scrollIntoView()
  }, [hash, search, key])
  const { user } = useAuth()
  const { hasAccount } = useSpace()
  const {
    deferred: deferredInstall,
    installMessage,
    promptInstall,
    clearInstallMessage,
  } = useInstallPrompt()

  return (
    <div className="app-frame">
      <AppHeader screen="settings" />
      <main className="app-scroll">
        <div className="workspace settings-book">
          <div className="page-title">
            <h1>Settings</h1>
          </div>
          <nav className="settings-jump" aria-label="Settings sections">
            {sections
              .filter(([id]) => hasAccount || id !== 'profile')
              .map(([id, label]) => (
                <Link key={id} to={'#' + id} replace>
                  {label}
                </Link>
              ))}
          </nav>
          <div className="settings-grid">
            {hasAccount && <ProfileSettings />}
            <section className="panel settings-card">
              <h2 id="partner">Your partner</h2>
              {hasAccount ? <Partners /> : <AccountForPartner />}
            </section>
            <section className="panel settings-card studio-card">
              <h2 id="notebooks">Your notebooks</h2>
              <NotebookStudio />
            </section>
            <section className="panel settings-card">
              <h2 id="overview">Personalise Overview</h2>
              <Customize />
            </section>
            <AppearancePicker />
            <FullScreenSetting />
            {!hasAccount ? (
              <section className="panel settings-card">
                <h2 id="notifications">Notifications</h2>
                <p>
                  <AlertsNeedAccount />
                </p>
              </section>
            ) : (
              user && <NotificationSettings userId={user.id} />
            )}
            {!iphoneOnly && (
              <section className="panel settings-card">
                <h2>Home screen</h2>
                {deferredInstall ? (
                  <button
                    className="secondary"
                    onClick={() => void promptInstall()}
                  >
                    Install OG Life
                  </button>
                ) : (
                  <p>
                    On iPad, tap Share, then Add to Home Screen. On Android,
                    choose Install app or Add to Home screen from your browser
                    menu.
                  </p>
                )}
                <StartsEmpty />
                {installMessage && (
                  <p className="notice">
                    {installMessage}{' '}
                    <button
                      className="text-action"
                      onClick={clearInstallMessage}
                    >
                      Dismiss
                    </button>
                  </p>
                )}
              </section>
            )}
          </div>
          {hasAccount && <SignOut />}
        </div>
      </main>
    </div>
  )
}
