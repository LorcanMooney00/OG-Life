import type { ReactNode } from 'react'
import { Flag } from './Flag'
import type { Side } from './keepView'
import { showFocused } from './showFocused'
import { useBoard } from './useBoard'

/**
 * The whiteboard beside the bookcase, written on in three columns. It is wider than
 * a phone, and moves under a finger. Whatever is in sight can be read and ticked.
 */
export function Board({ left, middle, right }: Record<Side, ReactNode>) {
  const { board, lookAt, show } = useBoard()
  const column = (side: Side, written: ReactNode) => (
    <div
      className="overview board-column"
      data-side={side}
      onClick={(e) => {
        const flag = (e.target as Element).closest<HTMLElement>('.board-flag')
        // The heading further down that it stands for comes right after it.
        if (flag?.dataset.to === 'up') show(flag.nextElementSibling!)
        else if (flag) lookAt(side)
      }}
    >
      {written}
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
      onFocus={(e) => showFocused(e.currentTarget, e.target)}
    >
      <div className="board-room">
        <div className="whiteboard">
          <div className="whiteboard-shine" aria-hidden="true" />
          <div className="whiteboard-top" aria-hidden="true" />
          <div className="board-surface">
            {column('left', left)}
            {column(
              'middle',
              <>
                <div className="board-home">
                  <Flag to="left">Today</Flag>
                  <Flag to="right">Today</Flag>
                </div>
                {middle}
              </>,
            )}
            {column('right', right)}
          </div>
          <div className="whiteboard-tray" aria-hidden="true" />
          <div className="whiteboard-wall" aria-hidden="true" />
          <div className="whiteboard-side" data-end="left" aria-hidden="true" />
          <div
            className="whiteboard-side"
            data-end="right"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  )
}
