let field: HTMLTextAreaElement | undefined

/**
 * Phones only open their keyboard during a tap, and the page that a tap opens is drawn
 * a moment later. So a field that nobody sees takes the pen first. Call it in the tap.
 */
export function openKeyboard() {
  closeKeyboard()
  field = document.createElement('textarea')
  field.ariaLabel = 'New note'
  field.autocapitalize = 'sentences'
  // An iPhone zooms in on letters that are smaller than this.
  field.style.cssText =
    'position: fixed; top: 0; width: 1px; height: 1px; opacity: 0; font-size: 16px'
  field.onblur = ({ target }) => (target as Element).remove()
  document.body.append(field)
  field.focus({ preventScroll: true })
}

export function closeKeyboard() {
  if (!field) return
  // Or losing the pen would take it away a second time, in the middle of this.
  field.onblur = null
  field.remove()
  field = undefined
}

/** Hands the pen over with `take`, and gives what was typed before that. */
export function takeKeyboard(take: () => void) {
  const typed = field?.isConnected ? field.value : ''
  take()
  closeKeyboard()
  return typed
}

/** The bars of a browser come and go as well, but are never this high. */
const KEYBOARD = 120
/** A height that lasts less than this only passes by, as when the phone is turned. */
const STANDS = 400

/**
 * Keeps `frame` within what can be seen above a phone's keyboard, until the function
 * it gives is called. The keyboard may lie over the page, and then only the visual
 * viewport tells of it, or the phone pushes the whole page up to show the pen. It can
 * also be put away without the pen leaving the page, and then this makes it leave.
 */
export function stayAboveKeyboard(frame: HTMLElement, onResize: () => void) {
  const seen = window.visualViewport
  if (!seen) return () => {}
  const page = document.documentElement
  let height = 0
  let isCovered = false
  let stood = { width: 0, height }
  let standing: number | undefined

  function stands() {
    const { width, height: before } = stood
    stood = { width: page.clientWidth, height }
    const hasGrown = stood.width === width && height - before > KEYBOARD
    if (hasGrown && !isCovered && document.hasFocus())
      (document.activeElement as HTMLElement).blur()
  }
  function fit() {
    const was = height
    // Pinching makes what is seen smaller too, and then nothing is in the way.
    height = Math.round(seen!.height * seen!.scale)
    if (scrollY) scrollTo(0, 0)
    frame.style.translate = ''
    const { top } = frame.getBoundingClientRect()
    frame.style.maxHeight = height - top + 'px'
    if (seen!.scale < 1.05 && seen!.offsetTop)
      frame.style.translate = `0 ${seen!.offsetTop}px`
    isCovered = page.clientHeight - height > KEYBOARD
    frame.toggleAttribute('data-keyboard', isCovered)
    // The first time, the pen may be too new for the page to know where it is.
    if (was ? height !== was : isCovered) onResize()
    clearTimeout(standing)
    standing = window.setTimeout(stands, STANDS)
  }
  fit()
  seen.addEventListener('resize', fit)
  seen.addEventListener('scroll', fit)
  window.addEventListener('focus', fit)
  return () => {
    clearTimeout(standing)
    seen.removeEventListener('resize', fit)
    seen.removeEventListener('scroll', fit)
    window.removeEventListener('focus', fit)
    frame.style.maxHeight = frame.style.translate = ''
    frame.removeAttribute('data-keyboard')
  }
}
