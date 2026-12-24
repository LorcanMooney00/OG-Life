import { useEffect, useRef, useState, type RefObject } from 'react'
import { useNow } from '../../hooks/useNow'
import { keepFullest } from '../../lib/notes/fullest'
import { isTick, linesOf, ticksIn, wordsIn } from '../../lib/notes/lines'
import { nameOf } from '../../lib/notes/names'
import { useNotes } from '../../lib/notes/useNotes'
import { Lines, type LinesHandle } from './editor/Lines'
import { NoteFoot } from './NoteFoot'
import { useLeaving } from './useLeaving'
import { usePageStart } from './usePageStart'
import { usePutAway } from './usePutAway'
import { useWho } from './useWho'

type Props = {
  id: string
  /** Just taken, so nobody has written on it yet. */
  fresh?: boolean
  openAt?: number
  lines: RefObject<LinesHandle | null>
  /** Called with its id once it is written on, and without when it is left. */
  onSaved: (id?: string) => void
  /** Out to the contents. Left out where they are beside this page. */
  onContents?: () => void
  /** Offers to put back what was torn out. */
  onTorn: (id: string, name: string) => void
  /** Tears it out by hand, so that it falls. */
  tearOut: (page: HTMLElement) => void
}

/** A note, on a page of its own: its lines, and what goes around them. */
export function NotePage({
  id,
  fresh,
  openAt,
  lines,
  onSaved,
  onContents,
  onTorn,
  tearOut,
}: Props) {
  const { notes, torn, news, book } = useNotes()
  const who = useWho()
  const now = useNow()
  const page = useRef<HTMLElement>(null)
  const [isWriting, setWriting] = useState(false)
  const [canUndo, setCanUndo] = useState(false)
  const note = notes.find((n) => n.id === id)
  const tornOut = torn.find((n) => n.id === id)
  const { body = '', front = false } = note ?? tornOut ?? {}
  const [full] = useState(() => keepFullest(body))
  useEffect(() => full.show(body), [full, body])
  usePageStart(page, openAt)
  // Its marks stay on the page for as long as it is open.
  usePutAway(() => book.read([id]))

  useLeaving(() => {
    onSaved()
    book.flush()
    book.read([id])
    const now = book.snapshot().notes.find((n) => n.id === id)
    if (!now || wordsIn(now.body)) return
    // Rubbed out bare is torn out. One that never had words just goes.
    const words = full.get()
    book.tearOut(id, words)
    if (wordsIn(words)) onTorn(id, nameOf(linesOf(words)))
  })

  function write(next: string) {
    // A page is only kept once there are words on it.
    if (!note && !wordsIn(next)) return
    if (tornOut) book.putBack(id)
    full.write(next)
    book.write(id, next)
    // Words typed before there was a line for them can come as the page is left.
    if (page.current) onSaved(id)
  }
  // The pen is lifted by the time of the click, if it was on the page.
  const wasWriting = useRef(false)

  const written = linesOf(body)
  const ticks = ticksIn(written)
  return (
    <article
      ref={page}
      className="note-page notes-sheet"
      tabIndex={-1}
      aria-label={nameOf(written) || 'A new note'}
    >
      {front && !isTick(written[0]) && <i className="notes-ribbon" />}
      <Lines
        ref={lines}
        id={id}
        body={body}
        news={news[id]}
        by={news[id] && who(news[id].by)}
        fresh={fresh && !note}
        onChange={write}
        onWriting={setWriting}
        onCanUndo={setCanUndo}
        onContents={onContents}
      />
      {wordsIn(body) && (
        <NoteFoot
          note={note}
          torn={tornOut}
          now={now}
          who={who}
          undo={canUndo && !isWriting ? () => lines.current!.undo() : undefined}
          untickAll={
            ticks.length > 1 && ticks.every(({ kind }) => kind === 'ticked')
              ? () => lines.current!.untickAll()
              : undefined
          }
          tearOut={() => tearOut(page.current!)}
        />
      )}
      {/* A tap on the blank paper puts the pen down there, or lifts it. */}
      <button
        className="note-blank"
        tabIndex={-1}
        aria-hidden="true"
        onPointerDown={() => (wasWriting.current = isWriting)}
        onClick={() => {
          if (!wasWriting.current) lines.current?.addLine()
        }}
      />
    </article>
  )
}
