import './AuthLayout.css'
import type { ReactNode } from 'react'
import { Landscape } from './Landscape'

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page desk">
      <div className="auth-shell">
        <aside className="binding">
          <div className="foil">
            <div className="book-name">OG Life</div>
            <span className="printers-mark" aria-hidden="true">
              ◆
            </span>
            <p>Shared planner</p>
            <Landscape />
          </div>
        </aside>
        <section className="auth-pane">
          <div className="auth-content">{children}</div>
        </section>
      </div>
    </main>
  )
}
