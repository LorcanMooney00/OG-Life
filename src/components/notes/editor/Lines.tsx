import { type Ref } from 'react'
import { linesOf } from '../../../lib/notes/lines'
import { isNamed } from '../../../lib/notes/names'
import type { News } from '../../../lib/notes/note'

export type LinesHandle = {
  /** Puts the pen on the line that waits at the end, or the only one of a bare page. */
  addLine: () => void
  undo: () => void
  untickAll: () => void
}

export type LinesProps = {
  ref?: Ref<LinesHandle>
  id: string
  /** Taken in as it changes elsewhere, without moving the pen or being undone. */
  body: string
  /** What someone else did to it, shown until the page is left. */
  news?: News
  /** Their name, for beside those lines. */
  by?: string
  /** A page that has just been taken, with the pen already on it. */
  fresh?: boolean
  /** The place of the line that was looked for. */
  openAt?: number
  onChange: (body: string) => void
  /** While the pen is on the page, the bar takes the place of the foot. */
  onWriting: (writing: boolean) => void
  onCanUndo: (canUndo: boolean) => void
  /** Out to the contents, from the bar. Left out where they are already in view. */
  onContents?: () => void
}

/** A stand-in that can only be read, until the real one is here. */
export function Lines({ body }: LinesProps) {
  const lines = linesOf(body)
  return (
    <div className="note-lines">
      {lines.map(({ kind, text }, i) => (
        <p
          key={i}
          className="note-line"
          data-kind={kind}
          data-name={(!i && isNamed(lines)) || undefined}
        >
          {text}
        </p>
      ))}
    </div>
  )
}
