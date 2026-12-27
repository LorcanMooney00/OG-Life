import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { haptic } from '../lib/haptics'
import { isAboveKeyboard } from '../lib/keyboard'
import { ignoreSecondTap } from '../lib/onePress'
import { seenAs, showLine } from './board/glide'
import { PenChoices } from './PenChoices'

type Draft<R> = {
  text?: string
  choice?: R
  /** What else a goal has on its line. See `draftGoal.ts`. */
  weekday?: number
  start?: string
  other?: string
}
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
  example,
  when,
  onWrite,
  children,
  onFocus,
  ...input
}: Props<R>) {
  const [drafts, setDrafts] = kept
  const field = useRef<HTMLInputElement>(null)
  // It keeps its place on the screen while the list grows above it. The board stays where
  // it is, and the pen goes on to the next line, for as long as that can be seen.
  const place = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (place.current === null) return
    const line = field.current!
    const { top } = line.getBoundingClientRect()
    const scroller = line.closest('[data-scrolls], .app-scroll')!
    if (scroller.matches('.board') && isAboveKeyboard(line, seenAs(line)))
      showLine(line)
    else scroller.scrollTop += top - place.current
    place.current = null
  })
  const options = Object.keys(choices ?? {}) as R[]
  const draft = (drafts[page] ?? {}) as Draft<R>
  const { text = '' } = draft
  const choice = draft.choice ?? options[0]
  // What was picked goes with the words, whether written or rubbed out.
  // Other words that are on it wait while the first are written again.
  const keep = (draft: Draft<R>) =>
    setDrafts({
      ...drafts,
      [page]: draft.text || draft.other ? draft : undefined,
    })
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
          onFocus={(e) => {
            setWriting(true)
            onFocus?.(e)
            // Left behind by words that were rubbed out some time ago.
            if (!text.trim() && draft.other) keep({})
          }}
          onBlur={() => setWriting(false)}
          value={text}
          onChange={(e) => keep({ ...draft, text: e.target.value })}
        />
        <button
          aria-label={`Add ${noun} ${at ?? ''}`.trim()}
          disabled={!text.trim()}
          // On a short page, what is new comes to stand under the finger.
          onClick={ignoreSecondTap}
        >
          Add {at}
        </button>
      </div>
      {choices && (
        <PenChoices
          legend="How often"
          name="how-often"
          choices={options.map((option) => [option, choices[option]] as const)}
          picked={choice}
          onPick={(choice) => keep({ ...draft, choice })}
        />
      )}
      {children}
    </form>
  )
}
