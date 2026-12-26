import type { BoardPage } from '../../scene/library'
import type { Pens } from '../../scene/room/plan'
import { followMover, halt, placeOf } from './glide'

const PENS = ['blue', 'green', 'black'] as const

/** The board on its page, for the scene that draws it and the room around it. */
export function boardIn(stage: HTMLElement): BoardPage | null {
  const writing = stage.querySelector<HTMLElement>('.whiteboard')
  if (!writing) return null
  const view = writing.closest<HTMLElement>('.board')!
  const above = parseFloat(getComputedStyle(view).getPropertyValue('--rail'))
  return {
    ...{ stage, writing, halt, follow: followMover },
    // Only what stays as it is while anything is moved by a transform.
    stand() {
      const {
        at: [across, down],
        scale,
      } = placeOf(view)
      const pens: Pens = {}
      for (const pen of PENS) {
        const at = parseFloat(writing.style.getPropertyValue(`--${pen}-pen`))
        if (!isNaN(at)) pens[pen] = at
      }
      const spot = {
        left: view.offsetLeft + writing.offsetLeft - across,
        top: view.offsetTop + writing.offsetTop - down,
        width: writing.offsetWidth,
        height: writing.offsetHeight,
      }
      return { spot, scale, pens, above }
    },
  }
}
