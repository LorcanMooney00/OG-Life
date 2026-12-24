import type { TouchEvent } from 'react'
import { useDominantHorizontalSwipe } from './useDominantHorizontalSwipe'

/** A swipe sideways turns the page, but not while a line is being written on. */
export function useTurnBySwipe(onTurn: (step: number) => void) {
  const swipe = useDominantHorizontalSwipe({
    onSwipeLeft: () => onTurn(1),
    onSwipeRight: () => onTurn(-1),
  })
  return {
    ...swipe,
    onTouchStart: (e: TouchEvent) => {
      if (!(e.target as Element).closest('input,.goal-draft'))
        swipe.onTouchStart(e)
    },
  }
}
