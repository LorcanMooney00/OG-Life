import type { ReactNode } from 'react'
import { Brand, Icon, WeekStrip } from './Design'

export function AuthLayout({ children }: { children: ReactNode }) {
  const today = new Date()
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <aside className="auth-landscape">
          <div className="mist-sky" aria-hidden="true" />
          <Brand />
          <div className="auth-caption">
            <h2>
              Your shared
              <br />
              <i>planner.</i>
            </h2>
            <p>One place for your plans, shopping, notes and reminders.</p>
          </div>
          <div className="week-glass">
            <div className="week-heading">
              <span>
                <Icon name="calendar" size={16} /> This week
              </span>
              <small>
                {today.toLocaleDateString(undefined, {
                  month: 'long',
                  year: 'numeric',
                })}
              </small>
            </div>
            <WeekStrip date={today} />
          </div>
        </aside>
        <section className="auth-pane">
          <div className="auth-content">{children}</div>
        </section>
      </div>
    </main>
  )
}
