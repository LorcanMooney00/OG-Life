import { readCache, writeCache } from '../../lib/deviceCache'
import { rememberedUser } from '../../lib/supabaseClient'
import { dressBoard, type LastBoard } from '../../scene/library'
import { placeOf } from './glide'
import { readInk } from './ink/readInk'
import { railUnder } from './place'

/** It is kept with everything else of this person, and goes with that when they sign out. */
const NAME = 'board'

/** Has the board hang beside the books as this person left it the last time, until that is
 * called. `photo` is the one that they have on it now, if any. */
export function hangLast(userId: string, photo?: string) {
  const last = readCache<LastBoard>(userId, NAME) ?? undefined
  const hangs = last?.ink?.photo
  if (hangs && photo) hangs.address ||= photo
  dressBoard(last)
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
    ink: readInk(view.querySelector<HTMLElement>('.whiteboard')!),
  }
  dressBoard(last)
  writeCache(userId, NAME, withoutPhoto(last))
}

/** A photo of their own is far too large to be there twice, see `hangLast`. */
function withoutPhoto(last: LastBoard): LastBoard {
  const { ink } = last
  if (!ink?.photo?.address.startsWith('data:')) return last
  return { ...last, ink: { ...ink, photo: { ...ink.photo, address: '' } } }
}
