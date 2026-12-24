import { useState } from 'react'
import { addDays, dateFormat, parseYmd, toYmd } from '../../lib/date'
import {
  firstDay,
  newGoal,
  pageOf,
  rhythms,
  weekRhythms,
  type Goal,
  type Rhythm,
} from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { readRepeat, type Written } from '../../lib/writtenRepeat'
import { WritingLine, type Kept } from '../WritingLine'
import { LockSwitch } from './LockSwitch'

const choices = {
  day: rhythms,
  week: weekRhythms as typeof rhythms,
  aim: undefined,
}
const nouns = { day: 'goal', week: 'week goal', aim: 'aim' }
const weekdayAndDate = dateFormat({
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})
const dayAndMonth = dateFormat({ day: 'numeric', month: 'short' })

/** The next line to write a goal on. It is private unless that is changed. */
export function GoalDraft({
  kind,
  today,
  date = today,
  placeholder,
  kept,
  onWrite,
  ...input
}: {
  kind: Goal['kind']
  today: Date
  /** Any day of the page that is open, if that is another one. */
  date?: Date
  placeholder: string
  kept: Kept
  onWrite: (goal: Goal) => void
  'data-add-here'?: ''
}) {
  const { me, partners } = useSpace()
  const page = pageOf(kind, date)
  // Half-written words stay behind on their page. The one for now goes without
  // its date, so that they are still there in the morning.
  const line = `goals ${kind} ${page === pageOf(kind, today) ? 'now' : page}`
  // What was picked stays behind too, so nothing is shared by accident.
  const [picked, setPicked] = useState({ line, shared: false, later: false })
  const { shared, later } =
    picked.line === line ? picked : { shared: false, later: false }
  const pick = (choice: { shared?: boolean; later?: boolean }) =>
    setPicked({ line, shared, later, ...choice })

  const read = (words: string): Written =>
    kind === 'aim' ? { title: words } : readRepeat(words, date)
  const make = (words: string, repeat: Rhythm = 'once') => {
    const said = read(words)
    // Picked by hand, "Once" takes the words as they are.
    const { title, start }: Written =
      said.repeat && repeat === 'once' ? { title: words } : said
    const first = firstDay(start ?? date, repeat)
    // "Every other Tuesday" could be this one or the one after.
    const other = start && repeat === 'biweekly' ? addDays(first, 7) : undefined
    const isForDay = !!start || !(repeat in weekRhythms)
    const goal = newGoal({
      title,
      creator: me.id,
      // Without a partner there is no lock to see it by.
      shared: shared && partners.length > 0,
      kind: isForDay ? 'day' : kind,
      start: isForDay ? toYmd((later && other) || first) : pageOf(kind, first),
      repeat,
    })
    return { goal, first, other }
  }

  const { text = '', choice } = kept[0][line] ?? {}
  const words = text.trim()
  // They were for the words that have been written or rubbed out.
  if (!words && (shared || later)) pick({ shared: false, later: false })
  const { goal, first, other } = make(
    words,
    (choice as Rhythm) ?? read(words).repeat,
  )
  return (
    <WritingLine<Rhythm>
      {...input}
      page={line}
      kept={kept}
      noun={nouns[kind]}
      placeholder={placeholder}
      choices={choices[goal.kind]}
      reads={(words) => read(words).repeat}
      note={
        words &&
        (other || goal.start !== page) && (
          <>
            Starts {weekdayAndDate(parseYmd(goal.start))}{' '}
            {other && (
              <button type="button" onClick={() => pick({ later: !later })}>
                or {dayAndMonth(later ? first : other)}
              </button>
            )}
          </>
        )
      }
      onWrite={(words, repeat) => onWrite(make(words, repeat).goal)}
    >
      {partners.length > 0 && (
        <LockSwitch
          shared={shared}
          onChange={(shared) => pick({ shared })}
          words={
            !shared
              ? 'Just me'
              : partners.length > 1
                ? 'All of us'
                : 'Both of us'
          }
        />
      )}
    </WritingLine>
  )
}
