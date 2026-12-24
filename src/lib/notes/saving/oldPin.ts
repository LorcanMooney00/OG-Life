import type { Preferences } from '../../space'
import type { NoteRow } from '../note'
import type { Notes } from './store'

/**
 * A note could once be pinned on one device. Now both keep pages at the front of the
 * book, and it moves there, as soon as the database has a front.
 */
export function moveOldPin(
  { pinnedNote }: Preferences,
  customize: (changes: Partial<Preferences>) => void,
  rows: NoteRow[],
  notes: Pick<Notes, 'keepAtFront'>,
) {
  if (!pinnedNote || !rows.some(({ front }) => front !== undefined)) return
  if (rows.some(({ id }) => id === pinnedNote))
    notes.keepAtFront(pinnedNote, true)
  customize({ pinnedNote: undefined })
}
