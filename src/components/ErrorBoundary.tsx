import { Component, type ErrorInfo, type ReactNode } from 'react'

/** A page that fails to draw should still offer a way back. */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('OG Life could not draw this page', error, info)
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="full-message" role="alert">
        <h1>This page didn’t open</h1>
        <p>
          Something went wrong on our side. Anything you’ve already saved is
          safe.
        </p>
        <button
          className="primary"
          onClick={() => window.location.assign('/app')}
        >
          Reload OG Life
        </button>
      </main>
    )
  }
}
