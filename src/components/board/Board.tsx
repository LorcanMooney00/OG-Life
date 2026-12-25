import type { ReactNode } from 'react'
import { Flag } from './Flag'
import { useBoard, type Side } from './useBoard'

/**
 * The board over the bookcase, with papers in three columns. It is wider than a
 * phone, and moves under a finger. Whatever is in sight can be read and ticked.
 */
export function Board({
  left,
  middle,
  right,
}: Record<Side, ReactNode>) {
  const { board, lookAt } = useBoard()
  const column = (side: Side, papers: ReactNode) => (
    <div
      className="overview board-column"
      data-side={side}
      onClick={(e) => {
        if ((e.target as Element).closest('.board-flag')) lookAt(side)
      }}
    >
      {papers}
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
    >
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
    </div>
  )
}
