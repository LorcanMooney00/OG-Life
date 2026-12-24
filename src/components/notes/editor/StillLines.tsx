import type { Ref } from 'react'
import { isTick } from '../../../lib/notes/lines'
import { TickMark } from '../../EventCheck'
import type { Row } from './rows'

/** The same page to read, until it can be written on. That is mostly a moment. */
export function StillLines({
  rows,
  canOnlyRead,
  ref,
}: {
  rows: Row[]
  canOnlyRead: boolean
  ref: Ref<HTMLDivElement>
}) {
  // The last one waits for words, which can't come then.
  const shown = canOnlyRead ? rows.slice(0, -1) : rows
  return (
    <div ref={ref} className="note-lines">
      {shown.map(({ line, gone, look }, i) => (
        <div
          key={i}
          className="note-line"
          data-kind={line.kind}
          data-gone={gone || undefined}
          {...look}
        >
          {isTick(line) && !gone && (
            <span
              className="note-box"
              role="checkbox"
              aria-checked={line.kind === 'ticked'}
              aria-disabled="true"
              aria-label={line.text}
            >
              <TickMark />
            </span>
          )}
          <p className="note-words">
            {gone || line.kind === 'ticked' ? (
              <span className="struck">{line.text}</span>
            ) : (
              line.text || <br />
            )}
          </p>
        </div>
      ))}
      {canOnlyRead && (
        <p className="notes-quiet" role="status">
          You can’t write here until you’re back online.
        </p>
      )}
    </div>
  )
}
