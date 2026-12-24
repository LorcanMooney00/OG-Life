import { useState } from 'react'
import { dateFormat, startOfDay } from '../../lib/date'
import { haptic } from '../../lib/haptics'
import type { AisleId } from '../../lib/shopping/aisles'
import { aisleOf } from '../../lib/shopping/aisleOf'
import { aisleFor, inOrder } from '../../lib/shopping/byAisle'
import { MAX_ITEM_NAME } from '../../lib/shopping/readLine'
import { useSpace } from '../../lib/space'
import type { ShoppingItem } from '../../types'
import { Sheet, SheetClose } from '../Design'
import { PenLoop } from '../Tally'
import { HowMany } from './HowMany'

const weekday = dateFormat({ weekday: 'long' })
const dayAndMonth = dateFormat({ day: 'numeric', month: 'long' })

/** "today", "yesterday", "on Tuesday", and before that "on 17 December" */
function when(iso: string) {
  const date = new Date(iso)
  const today = startOfDay(new Date())
  const days = Math.round((+today - +startOfDay(date)) / 86_400_000)
  if (days < 1) return 'today'
  if (days < 2) return 'yesterday'
  if (days > 365) return 'over a year ago'
  return 'on ' + (days < 7 ? weekday(date) : dayAndMonth(date))
}

type Props = {
  thing: ShoppingItem
  /** Whether an aisle that is picked can be kept. */
  canMove: boolean
  /** Only what has changed, and whether it goes on the list with it. */
  onSave: (changes: Partial<ShoppingItem>, putOn: boolean) => void
  onTakeOff: () => void
  onClose: () => void
}

/**
 * One thing: its name, how many, and the aisle it is in. It is on the list, or
 * else it was found on the shelf among what was bought before.
 */
export function ThingSlip({
  thing,
  canMove,
  onSave,
  onTakeOff,
  onClose,
}: Props) {
  const { me, partners, prefs } = useSpace()
  // Only what is changed here is saved, whatever your partner changes meanwhile.
  const [was] = useState(thing)
  const [name, setName] = useState(was.name)
  const [amount, setAmount] = useState(was.quantity ?? '')
  // Until an aisle is picked, the circle goes by the name.
  const [picked, setPicked] = useState<AisleId>()
  const circled = picked ?? aisleFor({ aisle: was.aisle, name })

  const written = name.trim()
  const quantity = amount.trim() || '1'
  // Null where the name says so anyway, so that the app goes on deciding.
  const aisle = picked === aisleOf(written) ? null : picked
  const changes: Partial<ShoppingItem> = {
    ...(written !== was.name && { name: written }),
    ...(quantity !== (was.quantity || '1') && { quantity }),
    ...(picked && aisle !== (was.aisle ?? null) && { aisle }),
  }
  const changed = Object.keys(changes).length > 0

  const bought = was.boughtAt && !was.purchased && when(was.boughtAt)
  const by =
    was.creator === me.id
      ? 'you'
      : partners.find(({ id }) => id === was.creator)?.name
  return (
    <Sheet title={was.name} onClose={onClose} unsaved={changed}>
      <form
        className="thing-slip"
        onSubmit={(e) => {
          e.preventDefault()
          // Your partner can cross it out meanwhile, and then it stays so.
          if (changed || was.purchased) onSave(changes, was.purchased)
          onClose()
        }}
      >
        <div className="thing-top">
          {/* First, or opening the slip would open the keyboard too. */}
          <SheetClose>Cancel</SheetClose>
          <label className="slip-line">
            <span className="sr-only">Name</span>
            <input
              autoComplete="off"
              maxLength={MAX_ITEM_NAME}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        </div>
        <HowMany amount={amount} onChange={setAmount} />
        {canMove && (
          <fieldset className="goal-options">
            <legend>Where it is</legend>
            {inOrder(prefs.aisleOrder).map(({ id, name }) => (
              <label key={id}>
                <input
                  type="radio"
                  name="aisle"
                  checked={circled === id}
                  onChange={() => {
                    setPicked(id)
                    haptic()
                  }}
                />
                <span>
                  {name}
                  <PenLoop />
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <div className="thing-foot">
          {!was.purchased && (
            <button
              type="button"
              className="text-action"
              onClick={() => {
                onTakeOff()
                onClose()
              }}
            >
              Take it off the list
            </button>
          )}
          <button className="primary" disabled={!written}>
            {was.purchased ? 'Put it on the list' : 'Save'}
          </button>
        </div>
        <p className="thing-past">
          <span>
            Added {by && 'by ' + by} {when(was.createdAt)}
          </span>
          {/* Bought today and still on the list is a slip of the finger. */}
          {bought && bought !== 'today' && <span>Last bought {bought}</span>}
        </p>
      </form>
    </Sheet>
  )
}
