import type { Goal } from '../../lib/goals'

/** Carries on from a list's heading, as what was pressed is no longer there. */
export function focusHeading(kind?: Goal['kind']) {
  const list = kind ? `.goal-list[data-kind='${kind}']` : '.goals-page'
  const heading = document.querySelector<HTMLElement>(list + ' h2')!
  heading.tabIndex = -1
  heading.focus({ preventScroll: true })
}
