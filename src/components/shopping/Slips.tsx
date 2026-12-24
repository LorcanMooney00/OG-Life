import { canMove } from '../../lib/shopping/byAisle'
import { circle, nameKey, takeOff } from '../../lib/shopping/list'
import type { ShoppingItem } from '../../types'
import { AisleOrder } from './AisleOrder'
import { RubOut } from './RubOut'
import { ThingSlip } from './ThingSlip'
import { oldWords } from './useWords'

/** A thing by its id, the order of the aisles, or old words to rub out. */
export type Slip = { thing: string } | 'order' | 'rub out'

/** The slip of paper that lies on the page. Each closes by itself. */
export function Slips({
  slip,
  items,
  onChange,
  onClose,
}: {
  slip: Slip | null
  items: ShoppingItem[]
  onChange: (next: ShoppingItem[], undo?: string) => void
  onClose: () => void
}) {
  if (!slip) return null
  if (slip === 'order') return <AisleOrder onClose={onClose} />
  if (slip === 'rub out')
    return (
      <RubOut
        things={oldWords(items)}
        onRubOut={(ids) => {
          const gone = items.filter(({ id }) => ids.includes(id))
          const count = new Set(gone.map(({ name }) => nameKey(name))).size
          onChange(
            items.filter((item) => !gone.includes(item)),
            count + (count === 1 ? ' word' : ' words') + ' rubbed out',
          )
        }}
        onClose={onClose}
      />
    )
  const thing = items.find(({ id }) => id === slip.thing)
  return (
    thing && (
      <ThingSlip
        key={thing.id}
        thing={thing}
        canMove={canMove(items)}
        onSave={(changes) => {
          const next = items.map((item) =>
            item === thing ? { ...item, ...changes } : item,
          )
          onChange(thing.purchased ? circle(next, thing.id) : next)
        }}
        onTakeOff={() =>
          onChange(takeOff(items, thing.id), thing.name + ' taken off the list')
        }
        onClose={onClose}
      />
    )
  )
}
