import type { ReactNode } from 'react'
import { AREAS, type Area } from './areas'
import { showFocused } from './showFocused'
import { useBoard } from './useBoard'

/**
 * The whiteboard on the wall beside the bookcase, with all there is to know on it. It
 * is wider than the screen, and moves under a finger with the wall and the `head` of
 * the page that hangs there. Each area is as many columns wide as it takes, see
 * `Areas`, and nothing on the board scrolls by itself.
 */
export function Board({ head, ...areas }: Record<Area | 'head', ReactNode>) {
  const { board, press, follow } = useBoard()
  return (
    <div
      ref={board}
      className="board"
      // It scrolls by itself, and pulling it down only refreshes at the top.
      data-scrolls=""
      role="region"
      aria-label="Overview"
      tabIndex={0}
      onFocus={(e) => showFocused(e.currentTarget, e.target)}
      onKeyDown={press}
    >
      <div className="board-room">
        <div className="board-plaster" aria-hidden="true" />
        <div className="whiteboard">
          {head}
          <div className="whiteboard-shine" aria-hidden="true" />
          <div className="whiteboard-top" aria-hidden="true" />
          <div className="board-surface">
            {AREAS.map((area) => (
              <div key={area} className="board-column" data-area={area}>
                <div className="overview board-flow">{areas[area]}</div>
              </div>
            ))}
          </div>
          <div className="whiteboard-tray" aria-hidden="true" />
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
