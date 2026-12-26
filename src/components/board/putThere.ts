import { animateBooks } from '../../lib/bookAnimation'
import type { Column } from './areas'
import { namesOf, signOf, type Sign } from './nameOf'
import type { Pens } from './place'

/** Puts on the board what goes by where its columns are: the head of the page, and the
 * signs beside the column that is looked at. */
export function putThere(view: HTMLElement) {
  const board = view.querySelector<HTMLElement>('.whiteboard')!
  const signs = [...board.querySelectorAll<HTMLElement>('.board-sign')]
  let said = ''
  let shown: (Sign | undefined)[] = []

  return {
    /** Where each sign leads to, the one on the left first. */
    to: (way: -1 | 1) => shown[way < 0 ? 0 : 1]?.to,

    /** It hangs over Goals, which are what is written in green. */
    head({ green }: Pens) {
      const at = green === undefined ? '' : green + 'px'
      board.style.setProperty('--goals', at)
    },

    signs(columns: Column[], at: number) {
      const names = namesOf(columns)
      shown = [signOf(names, at, -1), signOf(names, at, 1)]
      const { left, right } = columns[at]
      const says = JSON.stringify([shown, left, right])
      if (says === said) return
      const isElsewhere = !said || JSON.parse(said)[1] !== left
      said = says
      for (const [i, sign] of signs.entries()) {
        const words = shown[i]
        sign.toggleAttribute('data-shown', !!words)
        if (!words) continue
        sign.firstElementChild!.textContent = words.words
        sign.toggleAttribute('data-news', words.isNews)
        sign.dataset.area = columns[words.to].area
        const edge = i ? right : left
        sign.style.left = edge - board.offsetLeft + 'px'
        if (isElsewhere && animateBooks())
          sign.animate({ opacity: [0, 1] }, { duration: 200 })
      }
    },
  }
}
