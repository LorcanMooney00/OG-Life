import { useState } from 'react'
import { displayQuantity, normalizeQuantity } from '../../lib/shoppingDisplay'
import type { ShoppingItem } from '../../types'
import { Sheet } from '../Design'

type Props = {
  item: ShoppingItem
  onClose: () => void
  onSave: (next: { name: string; quantity: string | null }) => void
  onDelete: () => void
}

export function ShoppingEditSheet({ item, onClose, onSave, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [name, setName] = useState(item.name)
  const [qty, setQty] = useState(displayQuantity(item.quantity))
  return (
    <Sheet title="Edit item" onClose={onClose}>
      <div className="sheet-heading">
        <h2>Edit item</h2>
        <button className="text-action" onClick={onClose}>
          Cancel
        </button>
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
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Quantity or notes
          <input value={qty} onChange={(e) => setQty(e.target.value)} />
        </label>
        <button className="primary" disabled={!name.trim()}>
          Save item
        </button>
        {confirming ? (
          <div>
            <p className="empty-line">
              Remove “{item.name}” from the shared list?
            </p>
            <div className="field-pair">
              <button
                type="button"
                className="secondary"
                onClick={() => setConfirming(false)}
              >
                Keep item
              </button>
              <button type="button" className="danger" onClick={onDelete}>
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            className="danger"
            type="button"
            onClick={() => setConfirming(true)}
          >
            Delete item
          </button>
        )}
      </form>
    </Sheet>
  )
}
