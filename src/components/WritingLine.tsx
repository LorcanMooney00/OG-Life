import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { haptic } from '../lib/haptics'
import { ignoreSecondTap } from '../lib/onePress'
import { PenLoop } from './Tally'

type Draft<R> = { text?: string; choice?: R }
/** What is half-written on each page. */
export type Drafts = Record<string, Draft<string> | undefined>
export type Kept = [Drafts, (drafts: Drafts) => void]
type Props<R extends string> = {
  /** The page it is on. Half-written words stay behind when that turns. */
  page: string
  /** Where they are kept, as this line goes away while others are looked at. */
  kept: Kept
  /** "goal" is read out as "New goal" and "Add goal". */
  noun: string
  placeholder: string
  /** How often, with the usual answer first. */
  choices?: Record<R, string>
  /** How often, if the words say so. It is ringed until another is picked. */
  reads?: (words: string) => R | undefined
  /** Something to know about the choice that is picked. */
  note?: ReactNode
  /** Takes the place of the placeholder while the pen is on the line. */
  example?: string
  /** "at 15:30", if the words say so. The button repeats what it understood. */
  when?: (words: string) => string
  /** Return false when it could not be saved, and the words are kept. */
  onWrite: (text: string, choice: R) => boolean | void
  /** Anything else there is to choose, under how often. */
  children?: ReactNode
} & Omit<ComponentProps<'input'>, 'ref' | 'value' | 'onChange' | 'children'>

/** The next empty line on a page, with a pencilled box waiting for its tick. */
export function WritingLine<R extends string>({
  page,
  kept,
  noun,
  placeholder,
  choices,
  reads,
  note,
  example,
  when,
  onWrite,
  children,
  ...input
}: Props<R>) {
  const [drafts, setDrafts] = kept
  const field = useRef<HTMLInputElement>(null)
  // It keeps its place on the screen while the list grows above it.
  const place = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (place.current === null) return
    const { top } = field.current!.getBoundingClientRect()
    field.current!.closest('.app-scroll')!.scrollTop += top - place.current
    place.current = null
  })
  const options = Object.keys(choices ?? {}) as R[]
  const { text = '', choice: picked } = (drafts[page] ?? {}) as Draft<R>
  const choice = picked ?? reads?.(text) ?? options[0]
  // What was picked goes with the words, whether written or rubbed out.
  const keep = (draft: Draft<R>) =>
    setDrafts({ ...drafts, [page]: draft.text ? draft : undefined })
  const at = when?.(text)
  const [writing, setWriting] = useState(false)
  return (
    <form
      className="goal-draft"
      onSubmit={(e) => {
        e.preventDefault()
        const words = text.trim()
        if (!words || onWrite(words, choice) === false) return
        place.current = field.current!.getBoundingClientRect().top
        keep({})
        field.current?.focus()
        haptic()
      }}
    >
      <div>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.6 5.1 19.5 4.4 20 20.1 4.1 20.6Z" />
        </svg>
        <input
          aria-label={'New ' + noun}
          autoComplete="off"
          maxLength={240}
          {...input}
          ref={field}
          placeholder={(writing && example) || placeholder}
          onFocus={() => setWriting(true)}
          onBlur={() => setWriting(false)}
          value={text}
          onChange={(e) => keep({ text: e.target.value, choice: picked })}
        />
        <button
          aria-label={`Add ${noun} ${at ?? ''}`.trim()}
          disabled={!text.trim()}
          // On a short page, what is new comes to stand under the finger.
          onClick={(e) => e.detail && ignoreSecondTap()}
        >
          Add {at}
        </button>
      </div>
      {choices && (
        <fieldset className="goal-options">
          <legend className="sr-only">How often</legend>
          {options.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="how-often"
                value={option}
                checked={choice === option}
                onChange={() => {
                  keep({ text, choice: option })
                  haptic()
                }}
              />
              <span>
                {choices[option]}
                <PenLoop />
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {note && (
        <p className="goal-start" role="status">
          {note}
        </p>
      )}
      {children}
    </form>
  )
}
