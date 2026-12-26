import { useInsertionEffect, type ReactNode } from 'react'
import { useCovers } from '../useCovers'
import type { Area } from './areas'
import { askForLetters } from './letters'
import { showFocused } from './showFocused'
import { useBoard } from './useBoard'

/**
 * The whiteboard on the wall beside the bookcase, with all there is to know on it. It
 * is wider than the screen, and moves under a finger with the wall and the `head` of
 * the page that hangs there. Each area is as many columns wide as it takes, with Goals
 * in the middle, see `Areas`, and nothing on the board scrolls by itself. This is only
 * the writing: the board and the wall are drawn under that.
 */
export function Board({ head, ...areas }: Record<Area | 'head', ReactNode>) {
  const { board, press, follow } = useBoard()
  const { hand } = useCovers()
  // Before the page is measured for the first time, which asks for all the others.
  useInsertionEffect(() => askForLetters(hand), [hand])
  const written = (area: Area) => (
    <div className="board-column" data-area={area}>
      <div className="overview board-flow">{areas[area]}</div>
    </div>
  )
  return (
    <div
      ref={board}
      className="board"
      // It scrolls by itself, and pulling it down only refreshes at the top.
      data-scrolls=""
      role="region"
      aria-label="Overview"
      tabIndex={0}
      onFocus={(e) => showFocused(e.target)}
      onKeyDown={press}
    >
      <div className="board-room">
        <div className="whiteboard">
          {head}
          <div className="board-surface">
            <div className="board-plans">
              {written('today')}
              {written('soon')}
            </div>
            {written('goals')}
            {written('shopping')}
          </div>
          {([-1, 1] as const).map((way) => (
            <span
              key={way}
              className="board-sign"
              data-to={way < 0 ? 'left' : 'right'}
              aria-hidden="true"
              onClick={() => follow(way)}
            >
              <span />
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
