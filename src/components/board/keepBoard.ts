import { readCache, writeCache } from '../../lib/deviceCache'
import { rememberedUser } from '../../lib/supabaseClient'
import { dressBoard, type LastBoard } from '../../scene/library'
import { placeOf } from './glide'
import { railUnder } from './place'

/** It is kept with everything else of this person, and goes with that when they sign out. */
const NAME = 'board'

/** Has the board hang beside the books as this person left it the last time, until that is
 * called. */
export function hangLast(userId: string) {
  dressBoard(readCache<LastBoard>(userId, NAME) ?? undefined)
  return () => dressBoard()
}

/** Remembers how the board is right now, as its page is about to go. */
export function keepBoard(userId: string, view: HTMLElement) {
  const place = placeOf()
  // Whoever has signed out by now leaves nothing behind.
  if (!place || rememberedUser()?.id !== userId) return
  const { pens, spot } = place
  const last: LastBoard = {
    size: [spot.width, spot.height],
    screen: [innerWidth, innerHeight],
    ...{ above: railUnder(view), pens },
  }
  dressBoard(last)
  writeCache(userId, NAME, last)
}
