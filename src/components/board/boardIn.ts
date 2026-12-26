import { readyLibrary, type BoardPage } from '../../scene/library'
import { followMover, halt, placeOf } from './glide'

/** The board on its page, if one is open, for the scene that draws it and the room
 * around it. */
export function boardIn(stage: HTMLElement): BoardPage | null {
  const writing = stage.querySelector<HTMLElement>('.whiteboard')
  if (!writing || !placeOf() || readyLibrary()?.renderer.lacksBoard) return null
  const above = parseFloat(getComputedStyle(writing).getPropertyValue('--rail'))
  return {
    ...{ stage, writing, halt, follow: followMover },
    stand() {
      const place = placeOf()
      if (!place) return
      const { spot, scale, pens } = place
      return { spot, scale, pens, above }
    },
  }
}
