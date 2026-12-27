import { readyLibrary, type BoardPage } from '../../scene/library'
import { followMover, halt, placeOf } from './glide'
import { readInk } from './ink/readInk'
import { railUnder } from './place'
import { stillShown } from './stillShown'

/** The board on its page, if one is open, for the scene that draws it and the room
 * around it. */
export function boardIn(stage: HTMLElement): BoardPage | null {
  const writing = stage.querySelector<HTMLElement>('.whiteboard')
  if (!writing || !placeOf() || readyLibrary()?.renderer.lacksBoard) return null
  const above = railUnder(writing)
  return {
    ...{ stage, writing, halt, follow: followMover },
    shown: () => stillShown(stage.querySelector('.still-room')),
    read: () => readInk(writing),
    stand() {
      const place = placeOf()
      if (!place) return
      return { ...place, above }
    },
  }
}
