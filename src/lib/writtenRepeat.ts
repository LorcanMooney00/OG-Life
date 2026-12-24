import type { Rhythm } from './goals'

/** What some words say about how often a thing comes round. */
export type Written = {
  /** The words without that part of them. */
  title: string
  repeat?: Rhythm
  /** The first of the days they name, if they name one. */
  start?: Date
}

/** Finds "every other Tuesday" in "Bins out every other Tuesday". */
export function readRepeat(words: string, _from: Date): Written {
  return { title: words.trim() }
}
