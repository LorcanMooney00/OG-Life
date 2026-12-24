import { hasOtherWords, isOut, type Draft } from './draft'
import { wordsIn } from '../lines'
import { isTorn } from '../note'

/** What can be asked of the server. */
export type Step = 'look' | 'add' | 'change' | 'front' | 'tear' | 'putBack'

/** What it takes first until the server has the page like this, if anything. */
export function nextStep(draft: Draft): Step | undefined {
  const { base, body, tried, front, refused = [] } = draft
  const can = (step: Step) => !refused.includes(step)
  // After a lost reply, this tells whether that got through.
  if (tried) return can('look') ? 'look' : undefined

  const write = base.version ? 'change' : 'add'
  // A page without words is not sent.
  const isNew = !base.version || body !== base.body
  const toWrite = isNew && wordsIn(body) !== '' && can(write)
  if (isTorn(base)) {
    const isWanted =
      !isOut(draft) || (toWrite && hasOtherWords(body, base.body))
    return isWanted && can('putBack') ? 'putBack' : undefined
  }
  if (toWrite) return write
  if (!base.version) return undefined
  if (isOut(draft)) return can('tear') ? 'tear' : undefined
  return front !== undefined && can('front') ? 'front' : undefined
}

/** Whether only this device has something of the page, refused or not. */
export const isUnsent = (draft: Draft) =>
  nextStep({ ...draft, refused: undefined }) !== undefined
