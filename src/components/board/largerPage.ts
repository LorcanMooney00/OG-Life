/** Browsers are not always quite exact about this. */
const LARGER = 1.05

/** Whether the whole page is larger, as two fingers make it on any other page of the app.
 * An iPhone also does so by itself for somebody who writes in small letters. */
export const isPageLarger = () => (window.visualViewport?.scale ?? 1) > LARGER

/**
 * Leaves two fingers on the board to the browser for as long as the page is larger, or
 * nobody could make it small again there. The rest is in `moving.css`.
 */
export function letPageShrink(view: HTMLElement) {
  const look = () => view.toggleAttribute('data-larger-page', isPageLarger())
  const seen = window.visualViewport
  look()
  seen?.addEventListener('resize', look)
  return () => seen?.removeEventListener('resize', look)
}
