import { byHands } from '../../lib/hands/byHands'
import { isAtSide } from '../../lib/hands/fingers'
import { comeCloser } from './comeCloser'
import type { Mover } from './mover'
import { restOnNone } from './restingThumb'

/** What a mouse writes in or chooses from, rather than takes hold of. */
const FIELDS =
  'input:not([type="checkbox"]), textarea, select, [contenteditable]'

const isMouse = ({ pointerType }: PointerEvent) => pointerType === 'mouse'
const fieldAt = ({ target }: PointerEvent) =>
  (target as Element).closest<HTMLElement>(FIELDS)

/**
 * Lets the reader look over the wall with a finger or a mouse, in any direction, as far
 * as they like, and with two fingers from as near or as far as they like. It stays
 * however they leave it.
 */
export function lookOver(view: HTMLElement, mover: Mover) {
  const closer = comeCloser(view, mover)
  const stop = byHands(view, mover, {
    // Nobody writes on a board that is as small as that.
    leaves: (down) => isMouse(down) && !mover.isSmall && !!fieldAt(down),
    goesOn: closer.isComing,
    canPull: () => mover.isAtTop,
    begins(down, signal) {
      // At the side it may be a thumb that only holds the phone.
      const line = fieldAt(down)
      if (line && !isMouse(down) && isAtSide([down.clientX, down.clientY]))
        restOnNone(line, signal)
    },
  })
  return () => {
    stop()
    closer.stop()
  }
}
