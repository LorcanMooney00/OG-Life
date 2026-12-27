/** Android takes a finger that rests for a long press, a little later than this. */
const RESTS = 300

/**
 * With a long press Android gives the pen to a line, and the board goes there. A thumb
 * that only holds the phone means nothing by that, so once it rests, it rests on no line.
 * A tap is over by then. After the finger has left, the line can be pressed as before.
 */
export function restOnNone(line: HTMLElement, left: AbortSignal) {
  // It has the pen already, and someone may want to paste there.
  if (line === document.activeElement) return
  const press = (by: string) => (line.style.pointerEvents = by)
  const rests = setTimeout(press, RESTS, 'none')
  left.addEventListener('abort', () => {
    clearTimeout(rests)
    press('')
  })
}
