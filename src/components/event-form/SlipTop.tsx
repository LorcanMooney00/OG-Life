import type { ChangeEvent, ReactNode } from 'react'
import { SheetClose } from '../Design'

/** The top of a slip: the bar that stays in view, and the words of what it is. */
export function SlipTop({
  heading,
  noun,
  canSave,
  label,
  placeholder,
  words,
  onWords,
  children,
}: {
  heading: string
  /** "event" is read out as "Save event". */
  noun: string
  canSave: boolean
  label: string
  placeholder: string
  words: string
  onWords: (words: string) => void
  /** What comes between the two. */
  children?: ReactNode
}) {
  const field = {
    required: true,
    value: words,
    placeholder,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onWords(e.target.value),
  }
  return (
    <>
      <div className="event-header">
        <SheetClose>Cancel</SheetClose>
        <h2>{heading}</h2>
        <button
          className="primary"
          aria-label={'Save ' + noun}
          disabled={!canSave}
        >
          Save
        </button>
      </div>
      {children}
      <label className="event-title">
        <span className="sr-only">{label}</span>
        {/* A reminder has room for the notes of an event as well. */}
        {noun === 'reminder' ? (
          <textarea rows={1} maxLength={5000} {...field} />
        ) : (
          <input maxLength={500} {...field} />
        )}
      </label>
    </>
  )
}
