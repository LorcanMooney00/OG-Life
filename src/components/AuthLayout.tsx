import './AuthLayout.css'
import { useEffect, useState, type ReactNode } from 'react'
import { Brand, WeekStrip } from './Design'

export function AuthLayout({ children }: { children: ReactNode }) {
  const [today, setToday] = useState(() => new Date())
  useEffect(() => {
    const midnight = new Date(today)
    midnight.setHours(24, 0, 0, 0)
    const timer = window.setTimeout(
      () => setToday(new Date()),
      midnight.getTime() - Date.now(),
    )
    return () => clearTimeout(timer)
  }, [today])

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <Brand />
        <section className="auth-pane">
          <div className="auth-content">{children}</div>
        </section>
        <aside className="auth-landscape" aria-label="This week">
          <div className="auth-week">
            <h2>
              {today.toLocaleDateString(undefined, { month: 'long' })}{' '}
              <span>{today.getFullYear()}</span>
            </h2>
            <WeekStrip date={today} />
          </div>
        </aside>
      </div>
    </main>
  )
}
