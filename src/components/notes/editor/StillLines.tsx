import type { Ref } from 'react'
import { isTick } from '../../../lib/notes/lines'
import { TickMark } from '../../EventCheck'
import type { Row } from './rows'

/** The same page to read, for the moment until it can be written on. */
export function StillLines({
  rows,
  ref,
}: {
  rows: Row[]
  ref: Ref<HTMLDivElement>
}) {
  return (
    <div ref={ref} className="note-lines">
      {rows.map(({ line, gone, look }, i) => (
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
    </div>
  )
}
