import { animateBooks } from '../../lib/bookAnimation'

/** Lets a torn-out page fall off the book. Only its picture: the page is gone. */
export function fallAway(page: HTMLElement) {
  if (!animateBooks()) return
  const scroller = page.closest('[data-scrolls], .app-scroll')!
  const { top, left, width, height } = scroller.getBoundingClientRect()
  const falling = document.createElement('div')
  falling.className = 'falling-page'
  falling.inert = true
  falling.style.cssText = `top:${top}px;left:${left}px;width:${width}px;height:${height}px`
  const picture = page.cloneNode(true) as HTMLElement
  picture.style.marginTop = page.getBoundingClientRect().top - top + 'px'
  falling.append(picture)
  page.closest('.notes-book')!.append(falling)
  falling.addEventListener('animationend', () => falling.remove())
}
