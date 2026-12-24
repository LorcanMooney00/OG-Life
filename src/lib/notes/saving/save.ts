import type { SupabaseClient } from '@supabase/supabase-js'
import { isPermanent } from '../../outbox'
import {
  addPage,
  changePage,
  findPage,
  keepPageAtFront,
  putPageBack,
  tearPageOut,
} from './database'
import { isOut, type Draft } from './draft'
import type { Page } from '../note'
import type { Pages } from './pages'
import { nextStep, type Step } from './steps'

/** Enough for two people who write on the same page at the same time. */
const MOST_STEPS = 12

const now = () => new Date().toISOString()

/** The page as this makes it, or undefined when it has to be looked up. */
async function ask(
  step: Step,
  { base, body, front }: Draft,
  client: SupabaseClient,
  me: string,
): Promise<Page | undefined> {
  if (step === 'add') {
    try {
      return await addPage(client, base.id, body)
    } catch (error) {
      // It can be there already, from a request that seemed to be lost.
      const isThere = (error as { code?: string }).code === '23505'
      const page = isThere && (await findPage(client, base.id))
      if (page) return page
      throw error
    }
  }
  if (step === 'change') return changePage(client, base, body)
  if (step === 'front') return keepPageAtFront(client, base, front!)
  if (step === 'tear') {
    const page = await tearPageOut(client, base)
    return page && { ...page, tornBy: me, tornAt: now() }
  }
  if (step === 'putBack') await putPageBack(client, base.id)
}

/** Takes one step. True when that has brought new words to the server. */
async function take(
  step: Step,
  draft: Draft,
  client: SupabaseClient,
  pages: Pages,
): Promise<boolean> {
  const { id, version } = draft.base
  const isWriting = step === 'add' || step === 'change'
  const asking = isWriting ? { body: draft.body } : {}
  const tried = step === 'look' ? draft.tried : asking
  /**
   * Each time anew, as a letter in another tab can have been written over it. False
   * once a list that came in meanwhile knows more than the answer does.
   */
  function remember() {
    const isAsBefore = pages.draft(id)?.base.version === version
    if (isAsBefore) pages.remember(id, { tried })
    return isAsBefore
  }
  // So that nothing done until the answer comes is taken for how it was before.
  remember()
  let asked = step
  try {
    const page = await ask(step, draft, client, pages.me)
    asked = 'look'
    // Without one, someone was first. That can be this very request, sent twice.
    const found = page ?? (await findPage(client, id))
    if (remember()) pages.find(id, found)
    return isWriting && !!page
  } catch (error) {
    if (isPermanent(error)) {
      // It is only tried again once something else has been done to the page.
      const isSame = pages.draft(id)?.edits === draft.edits
      const refused = isSame ? [...(draft.refused ?? []), asked] : undefined
      // A refused look does not tell what became of the request before it.
      const known = asked !== 'look' && { tried: undefined }
      pages.remember(id, { refused, ...known })
    } else remember()
    throw error
  }
}

/** Sends what is left to send of one page, one step after the other. */
export async function savePage(
  client: SupabaseClient,
  pages: Pages,
  id: string,
): Promise<void> {
  for (let i = 0; i < MOST_STEPS; i++) {
    const draft = pages.draft(id)
    const step = draft && nextStep(draft)
    if (!step) return
    const isWritten = await take(step, draft, client, pages)
    // What was written in the meantime waits until the pen rests.
    const left = pages.draft(id)
    if (isWritten && left && !isOut(left) && nextStep(left) === 'change') return
  }
  throw Object.assign(new Error('The page kept changing'), { code: 'XX000' })
}
