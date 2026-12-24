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

const weekdays = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]
/** From three letters on, so it is understood while it is being written. */
const DAY = `(?:${weekdays.flatMap((name) => [...name].map((_, i) => name.slice(0, name.length - i)).slice(0, -2)).join('|')})s?`
const DATE = '(?:3[01]|[12]?\\d)(?:st|nd|rd|th)'
const EVERY = '(?:every|each)'
const OTHER = `(?:${EVERY} (?:other|second|2nd|alternate)|alternate)`
const PART = '(?:morning|afternoon|evening|night)'
/** "Order weekly planner" says what kind of planner, and not how often. */
const alone = (words: string) =>
  `(?:${words})(?=$|[,;:.!?)]| (?:[–—-]|on|at|in|for|with|before|after|from|until|and) )`

/** What people write, the longest first. */
const phrases: [Rhythm, string][] = [
  [
    'monthly',
    `(?:the )?${DATE},? (?:of )?(?:${EVERY} month|${alone('monthly')})`,
  ],
  ['monthly', `${EVERY} ${DATE} of (?:the|${EVERY}) month`],
  [
    'monthly',
    `(?:${EVERY} month|once a month|monthly),? (?:on )?(?:the )?${DATE}`,
  ],
  ['monthly', `${EVERY} month|once a month|${alone('monthly')}`],
  ['biweekly', `${OTHER} ${DAY}`],
  [
    'biweekly',
    `(?:${DAY} )?(?:${OTHER} weeks?|every (?:2|two) weeks|${EVERY} fortnight|once a fortnight|${alone('fortnightly|bi-?weekly')})(?:,? (?:on )?${DAY})?`,
  ],
  [
    'weekdays',
    `${EVERY} weekday|weekdays|(?:${EVERY} )?mon(?:day)? ?(?:[-–]|to|till|until|through) ?fri(?:day)?`,
  ],
  ['weekends', `${EVERY} weekend|weekends`],
  [
    'weekly',
    `(?:${DAY} )?(?:${EVERY} week|once a week|${alone('weekly')})(?:,? (?:on )?${DAY})?`,
  ],
  ['weekly', `${EVERY} ${DAY}|(?:${weekdays.join('|')})s|${DAY} ${PART}s`],
  ['daily', `${EVERY} (?:day|${PART})|once a day|${alone('daily|everyday')}`],
]
const table = phrases.map(
  ([repeat, words]) =>
    [
      repeat,
      new RegExp(
        `(^|[ (])((?:at least )?(?:(?:on|at|once) )?(?:${words})( ${PART})?)(?=$|[ ,;:.!?)])`,
        'i',
      ),
    ] as const,
)

/** What comes before or after "every week" when it is a rhythm of another kind. */
const JOIN = '(?:[,/&+–-]|and|or|to)'
const before = new RegExp(
  `(?:\\b(?:times|twice|than|of|for)|\\d ?x|\\b(?:${DAY}|${DATE})(?: ?${JOIN})?)$`,
  'i',
)
const after = new RegExp(
  `^,? ?(?:(?:of|or|except|but|twice|\\w+ times|\\d+ ?x)\\b|${JOIN}? ?(?:on (?:the |a )?(?:\\w+ )?)?(?:${DAY}|${DATE})\\b)`,
  'i',
)

/** The first day from that one on that is a Tuesday, or the 15th. */
function firstOf(said: string, repeat: Rhythm, from: Date) {
  const date = Number(/\d+/.exec(said)?.[0])
  const name = new RegExp(`\\b${DAY}\\b`, 'i').exec(said)?.[0]
  const day = weekdays.findIndex(
    (d) => name && d.startsWith(name.slice(0, 3).toLowerCase()),
  )
  const suits = (d: Date) =>
    repeat === 'monthly' ? d.getDate() === date : d.getDay() === day
  return Array.from({ length: 62 }, (_, i) => addDays(from, i)).find(suits)
}

/** Finds "every other Tuesday" in "Bins out every other Tuesday". */
export function readRepeat(words: string, from: Date): Written {
  const plain = { title: words.trim() }
  const line = plain.title.replace(/\s+/g, ' ')
  for (const [repeat, pattern] of table) {
    const found = pattern.exec(line)
    if (!found) continue
    const [all, gap, said, part] = found
    const left = line.slice(0, found.index)
    const right = line.slice(found.index + all.length)
    const title = tidy(left + gap + right)
    if (
      !title ||
      before.test(left.trimEnd()) ||
      after.test(right) ||
      readRepeat(title, from).repeat
    )
      return plain
    const start =
      repeat === 'daily' || repeat === 'weekdays' || repeat === 'weekends'
        ? undefined
        : firstOf(said, repeat, from)
    // "Every Tuesday night" stays whole, as a night on its own says too little.
    if (part) return { ...plain, repeat, start }
    // What follows "Every Tuesday" is the start of the words now.
    const capital = !left && /^\p{Lu}/u.test(line)
    return {
      title: capital ? title[0].toUpperCase() + title.slice(1) : title,
      repeat,
      start,
    }
  }
  return plain
}
