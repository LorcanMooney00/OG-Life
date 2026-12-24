import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lines, type LinesHandle } from './editor/Lines'

const START = [
  'Practice page',
  'Tap here and write. Nothing on this page is kept.',
  '# Tick what works',
  '☐ The row of words sits right on the keyboard',
  '☐ It’s back in its place after closing the keyboard and opening it again',
  '☐ Every word I write stays as I wrote it',
  '☐ Return at the end of this line gives a new box',
].join('\n')

/** A page of the new Notes book, to try on a real phone before the book is here. */
export function PracticePage() {
  const navigate = useNavigate()
  const lines = useRef<LinesHandle>(null)
  const [body, setBody] = useState(START)
  const [isWriting, setWriting] = useState(false)
  // The pen is lifted by the time of the click, if it was on the page.
  const wasWriting = useRef(false)
  return (
    <div className="notes-book">
      <article className="note-page notes-sheet" aria-label="Practice page">
        <Lines
          ref={lines}
          id="practice"
          body={body}
          onChange={setBody}
          onWriting={setWriting}
          onCanUndo={() => {}}
          onContents={() => navigate('/app?screen=notes', { replace: true })}
        />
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
      <button
        hidden
        data-add-here=""
        onClick={() => lines.current?.addLine()}
      />
    </div>
  )
}
