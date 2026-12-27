import { raise } from './glide'

/** The keyboard has come, and the phone has pushed the page up for the line if it does,
 * once nothing more was heard of them for so long. */
const THERE = 150
/** A line of the board with choices that open under it. */
const LINE = '.board-column .goal-draft > div > input'
let later = 0

/**
 * A phone sees to it that the line with the pen is above its keyboard, but it knows nothing
 * of the choices that open under that. So once it has done its own part, the board goes up
 * by what is missing of them, and stays there.
 */
export function makeRoom() {
  clearTimeout(later)
  later = window.setTimeout(() => {
    const line = document.activeElement
    if (line?.matches(LINE) && !raise(line)) makeRoom()
  }, THERE)
}

const { visualViewport: seen, document: page } = globalThis
seen?.addEventListener('resize', makeRoom)
seen?.addEventListener('scroll', makeRoom)
// At its end the board only gets long enough for the choices once they are open.
page?.addEventListener('input', makeRoom)
// It never goes against a hand on the board.
page?.addEventListener('pointerdown', () => clearTimeout(later), true)
