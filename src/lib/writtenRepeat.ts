import { addDays } from './date'
import type { Rhythm } from './goals'
import { tidy } from './writtenTime'

/** What some words say about how often a thing comes round. */
export type Written = {
  /** The words without that part of them. */
  title: string
  repeat?: Rhythm
  /** The first of the days they name, if they name one. */
  start?: Date
}

const names = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]
/** From three letters on, so it is understood while it is being written. */
const short = names.flatMap((name) =>
  [...name.slice(2)].map((_, i) => name.slice(0, name.length - i)),
)
const PART = '(?:morning|afternoon|evening|night)'
const DAY = `(?:${short.join('|')})s?(?: ${PART}s?)?`
const DAYS = `(?:${names.join('|')})(?:s| ${PART}s)`
const NUMBER = '(?:3[01]|[12]\\d|[1-9])'
const DATE = `(?:${NUMBER}(?:st|nd|rd|th)|first)`
const EVERY = '(?:every|each)'
const OTHER = `(?:${EVERY} (?:other|second|2nd|alternate)|alternate)`

/** "Order weekly planner" says what kind of planner it is, not how often. */
const alone = (words: string) =>
  `(?:${words})(?=$|[,;:.!?)]| (?:[–—-]|on|at|in|for|with|before|after|from|until|and) )`
const onDay = (often: string) =>
  `(?:${DAY},? )?(?:${often})(?:,? (?:on (?:a )?)?${DAY})?`
const onDate = (often: string) =>
  `(?:the )?${DATE},? (?:of )?(?:${often})|(?:${often})(?:,? (?:on )?(?:the )?${DATE}|,? on the ${NUMBER})?`

/** What people write. The first that is found counts, so "every week" is last. */
const phrases: [Rhythm, string][] = [
  [
    'monthly',
    onDate(`${EVERY} month|once (?:a|per) month|${alone('monthly')}`) +
      `|${EVERY} ${DATE} of the month`,
  ],
  [
    'biweekly',
    onDay(
      `${OTHER} weeks?|every (?:2|two) weeks|(?:${EVERY}|once a) fortnight|${alone('fortnightly|bi[- ]?weekly')}`,
    ) + `|${OTHER} ${DAY}`,
  ],
  [
    'weekdays',
    `${EVERY} (?:week|work|working) ?day|on weekdays|${alone('weekdays')}|(?:from |every )?mon(?:day)? ?(?:[–-]|to|till|until) ?fri(?:day)?`,
  ],
  ['weekends', `${EVERY} week[- ]?end|(?:on|at) weekends|${alone('weekends')}`],
  [
    'daily',
    `${EVERY} (?:day|${PART})|once (?:a|per) day|${alone('daily|everyday')}`,
  ],
  [
    'weekly',
    onDay(`${EVERY} week|once (?:a|per) week|${alone('weekly')}`) +
      `|${EVERY} ${DAY}|on ${DAYS}|${alone(DAYS)}`,
  ],
]
const table = phrases.map(
  ([repeat, words]) =>
    [
      repeat,
      new RegExp(
        `(^|[ (])((?:at least )?(?:(?:on(?: a)?|once) )?(?:${words})(?: ${PART})?)(?=$|[ ,;:.!?)])`,
        'i',
      ),
    ] as const,
)

/** Beside these it is another rhythm: "3 times every week", "every day but Sunday". */
const JOIN = '(?:[,/&+–-]|and|or|to)'
const before = new RegExp(
  `\\b(?:not|nearly|almost|than|times|twice|\\d+ ?x|of|for|the|my|our|every(?: \\S+)?|(?:${DAY}|${DATE})(?: ?${JOIN})?)$`,
  'i',
)
const after = new RegExp(
  `^,? ?(?:of|or|but|except|only|end|twice|\\S+ times|on the last|(?:${JOIN} ?)?(?:on (?:the |a )?(?:\\S+ )?)?(?:${DAY}|${DATE}))(?=$|[ ,;:.!?)])`,
  'i',
)

const weekdayIn = (words: string, letters?: number) =>
  names.findIndex((name) =>
    new RegExp('\\b' + name.slice(0, letters), 'i').test(words),
  )

/** The first day from that one on that they name, as in "Tuesdays" or "the 15th". */
function firstDayIn(said: string, line: string, repeat: Rhythm, from: Date) {
  const date = /first/i.test(said) ? 1 : Number(/\d+/.exec(said)?.[0])
  // "Sunday roast every week" names one too.
  const weekday = [weekdayIn(said, 3), weekdayIn(line)].find((i) => i >= 0)
  const suits = (day: Date) =>
    repeat === 'monthly' ? day.getDate() === date : day.getDay() === weekday
  if (['weekly', 'biweekly', 'monthly'].includes(repeat))
    return Array.from({ length: 62 }, (_, i) => addDays(from, i)).find(suits)
}

/**
 * Finds "every other Tuesday" in "Bins out every other Tuesday", and takes it out
 * of the name. Words that don't clearly say how often stay as they are.
 */
export function readRepeat(words: string, from: Date): Written {
  const plain = { title: words.trim() }
  const line = plain.title.replace(/\s+/g, ' ')
  for (const [repeat, pattern] of table) {
    const found = pattern.exec(line)
    if (!found) continue
    const [all, gap, said] = found
    const left = line.slice(0, found.index)
    const right = line.slice(found.index + all.length)
    // The "on" in "Put a wash on every Saturday" is not about the day.
    const on =
      /^on e/i.test(said) &&
      /\b(?:put|turn|switch|leave|keep|log|sign)\b/i.test(left)
    const rest = tidy(
      left.replace(/ (?:is|are)$/i, '') +
        (on ? ' on' : '') +
        gap +
        right.replace(/^ (?:is|are) /i, ' '),
    )
    if (
      !/[^\s\p{P}]/u.test(rest) ||
      before.test(left) ||
      after.test(right) ||
      table.some(([, another]) => another.test(rest))
    )
      return plain
    // What came after "Every Tuesday" is the start of the words now.
    const capital = !left && /^\p{Lu}/u.test(line)
    const title = capital ? rest[0].toUpperCase() + rest.slice(1) : rest
    return {
      // "Every Tuesday night" stays, as "night" would say too little.
      title: new RegExp('\\b' + PART, 'i').test(said) ? plain.title : title,
      repeat,
      start: firstDayIn(said, line, repeat, from),
    }
  }
  return plain
}
