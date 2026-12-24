import type { ReactNode } from 'react'
import { SheetClose } from '../Design'

/** The top of a slip: the bar that stays in view, and the words of what it is. */
export function SlipTop({
  heading,
  noun,
  canSave,
  label,
  placeholder,
  maxLength,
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
  maxLength: number
  words: string
  onWords: (words: string) => void
  /** What comes between the two. */
  children?: ReactNode
}) {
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
        <input
          required
          value={words}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onWords(e.target.value)}
        />
      </label>
    </>
  )
}
