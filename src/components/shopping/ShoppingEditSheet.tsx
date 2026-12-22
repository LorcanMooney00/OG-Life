import { useState } from 'react'
import { displayQuantity, normalizeQuantity } from '../../lib/shoppingDisplay'
import { MAX_ITEM_NAME, MAX_QUANTITY } from '../../lib/shoppingList'
import type { ShoppingItem } from '../../types'
import { Sheet, SheetClose } from '../Design'

type Props = {
  item: ShoppingItem
  onClose: () => void
  onSave: (next: { name: string; quantity: string | null }) => void
  onDelete: () => void
}

export function ShoppingEditSheet({ item, onClose, onSave, onDelete }: Props) {
  const [name, setName] = useState(item.name)
  const [qty, setQty] = useState(displayQuantity(item.quantity))
  return (
    <Sheet
      title="Edit item"
      onClose={onClose}
      unsaved={name !== item.name || qty !== displayQuantity(item.quantity)}
    >
      <div className="sheet-heading">
        <h2>Edit item</h2>
        <SheetClose>Cancel</SheetClose>
      </div>
      <form
        className="form-stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim())
            onSave({ name: name.trim(), quantity: normalizeQuantity(qty) })
        }}
      >
        <label>
          Item name
          <input
            className="handwritten"
            autoFocus
            required
            maxLength={MAX_ITEM_NAME}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Quantity or notes
          <input
            maxLength={MAX_QUANTITY}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <button className="primary" disabled={!name.trim()}>
          Save item
        </button>
        {/* The list offers Undo, so removing doesn't need a second question. */}
        <button className="danger" type="button" onClick={onDelete}>
          Remove item
        </button>
      </form>
    </Sheet>
  )
}
