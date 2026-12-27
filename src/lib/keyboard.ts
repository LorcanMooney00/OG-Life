/** It is off the page once it has lost the pen, but still has what was typed. */
let field: HTMLTextAreaElement | undefined

/**
 * Phones only open their keyboard during a tap, and the page that a tap opens is drawn
 * a moment later. So a field that nobody sees takes the pen first. Call it in the tap.
 */
export function openKeyboard(typed = '') {
  closeKeyboard()
  field = document.createElement('textarea')
  field.value = typed
  field.ariaLabel = 'New note'
  field.autocapitalize = 'sentences'
  // An iPhone zooms in on letters that are smaller than this.
  field.style.cssText =
    'position: fixed; top: 0; width: 1px; height: 1px; opacity: 0; font-size: 16px'
  field.onblur = ({ target }) => (target as Element).remove()
  document.body.append(field)
  field.focus({ preventScroll: true })
}

/** Gives what was typed, which is only given once. */
export function closeKeyboard() {
  if (!field) return ''
  const typed = field.value
  // Or losing the pen would take it away a second time, in the middle of this.
  field.onblur = null
  field.remove()
  field = undefined
  return typed
}

/** The choices for a line open right under it. */
const CHOICES = 60

/** Whether a line that is written on can be seen above a phone's keyboard, with what
 * opens under it. On the board both can be `large` times as large as usual. */
export function isAboveKeyboard(line: Element, large = 1) {
  const { offsetTop, height } = window.visualViewport ?? {
    ...{ offsetTop: 0, height: innerHeight },
  }
  const { bottom } = line.getBoundingClientRect()
  return bottom + large * CHOICES < offsetTop + height
}

/** The bars of a browser come and go as well, but are never this high. */
const KEYBOARD = 120
/** From the middle of a line on the board up to its top, with a pixel to spare, and down
 * to where its choices end. */
const UP = 23
const DOWN = 66
/** From its top down to where the words of them end. */
const WORDS = 77

/** How far a line has to go up, on a board that is so `large`, for its choices to be above
 * the keyboard once they open. If all of the line is behind it too, the phone pushes the
 * page up for that. On a phone on its side the line stays below the head of the page, or
 * the browser would take it back there, and without room for the choices it stays put. */
export function behindKeyboard(line: Element, large: number) {
  const seen = window.visualViewport
  const page = document.documentElement.clientHeight
  if (!seen || page - seen.height * seen.scale < KEYBOARD) return 0
  const board = line.closest<HTMLElement>('.board')!
  const free = parseFloat(getComputedStyle(board).scrollPaddingTop)
  // The board itself is drawn smaller while the reader steps back from it.
  const { top: frame } = board.parentElement!.getBoundingClientRect()
  const head = Math.max(frame + board.offsetTop + free, seen.offsetTop)
  const ends = seen.offsetTop + seen.height
  const { top, bottom } = line.getBoundingClientRect()
  if (top > ends || ends - head < large * WORDS) return 0
  const to = Math.max(ends - large * DOWN, head + large * UP)
  return Math.max(0, Math.ceil((top + bottom) / 2 - to))
}

/** All there is above it when a phone lies on its side is less than this. */
const LOW = 250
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
    frame.toggleAttribute('data-low', height < LOW)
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
    frame.removeAttribute('data-low')
  }
}
