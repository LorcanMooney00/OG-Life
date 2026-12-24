import { useState } from 'react'
import { toYmd } from '../../lib/date'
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
import { readRepeat } from '../../lib/writtenRepeat'
import { WritingLine, type Kept } from '../WritingLine'
import { WhoSees } from './WhoSees'

const choices = {
  day: rhythms,
  week: weekRhythms as typeof rhythms,
  aim: undefined,
}
const nouns = { day: 'goal', week: 'week goal', aim: 'aim' }

/** The next line to write a goal on. It is private unless that is changed. */
export function GoalDraft({
  kind,
  date,
  placeholder,
  kept,
  onWrite,
  ...input
}: {
  kind: Goal['kind']
  /** Any day of the page that is open or, for an aim, today. */
  date: Date
  placeholder: string
  kept: Kept
  onWrite: (goal: Goal) => void
  'data-add-here'?: ''
}) {
  const { me } = useSpace()
  const [shared, setShared] = useState(false)
  const page = pageOf(kind, date)
  const read = (words: string) =>
    kind === 'aim' ? { title: words } : readRepeat(words, date)
  /** What will be written, unless how often was picked by hand. */
  const goalFrom = (words: string, repeat: Rhythm = 'once') => {
    const said = read(words)
    const { title, start } =
      said.repeat === repeat ? said : { title: words, start: undefined }
    return newGoal({
      title,
      creator: me.id,
      shared,
      // A day that is named makes it something for that day.
      kind: start ? 'day' : kind,
      start:
        kind === 'week' && !start
          ? page
          : toYmd(firstDay(start ?? date, repeat)),
      repeat,
    })
  }
  return (
    <WritingLine<Rhythm>
      {...input}
      page={`goals ${kind} ${kind === 'aim' ? '' : page}`}
      kept={kept}
      noun={nouns[kind]}
      placeholder={placeholder}
      choices={choices[kind]}
      reads={(words) => read(words).repeat}
      onWrite={(words, repeat) => {
        onWrite(goalFrom(words, repeat))
        setShared(false)
      }}
    >
      <WhoSees shared={shared} onChange={setShared} />
    </WritingLine>
  )
}
