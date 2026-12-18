import { useState } from 'react'
import type { ShoppingItem } from '../../types'
import { Icon, Sheet } from '../Design'
import { ShoppingComposer } from './ShoppingComposer'

type Props = {
  items: ShoppingItem[]
  previous: Set<string>
  onChange: (next: ShoppingItem[]) => void
  onToggle: (id: string, bought: boolean) => void
  onExit: () => void
}

export function ShopMode({
  items,
  previous,
  onChange,
  onToggle,
  onExit,
}: Props) {
  const [adding, setAdding] = useState(false)
  const remaining = items.filter((item) => !item.purchased)
  const basket = items.filter(
    (item) => item.purchased && !previous.has(item.id),
  )
  const total = basket.length + remaining.length
  const row = (item: ShoppingItem) => (
    <li key={item.id}>
      <button
        className="trip-item"
        aria-pressed={item.purchased}
        onClick={() => onToggle(item.id, !item.purchased)}
      >
        <span className={'check-item' + (item.purchased ? ' bought' : '')}>
          <span>{item.purchased && <Icon name="check" size={18} />}</span>
        </span>
        <b>{item.name}</b>
        {item.quantity && item.quantity !== '1' && (
          <span className="quantity">{item.quantity}</span>
        )}
      </button>
    </li>
  )
  return (
    <section className="trip">
      <div className="trip-bar">
        <div className="shop-title">
          <h1 aria-live="polite">
            {remaining.length ? remaining.length + ' left' : 'All done'}
          </h1>
          <button
            className="round-button"
            aria-label="Add to this shop"
            onClick={() => setAdding(true)}
          >
            <Icon name="plus" />
          </button>
          <button className="primary" onClick={onExit}>
            Finish shop
          </button>
        </div>
        <div className="trip-progress">
          <progress value={basket.length} max={total || 1} />
          <span>
            {basket.length} of {total} in basket
          </span>
        </div>
      </div>
      {remaining.length ? (
        <ul className="panel trip-list" aria-label="To buy">
          {remaining.map(row)}
        </ul>
      ) : (
        <div className="panel trip-done">
          <span className="icon-tile">
            <Icon name="check" />
          </span>
          <h2>Everything’s in the basket</h2>
        </div>
      )}
      {basket.length > 0 && (
        <>
          <h2 className="section-label">In the basket</h2>
          <ul className="panel trip-list" aria-label="In the basket">
            {basket.map(row)}
          </ul>
        </>
      )}
      {adding && (
        <Sheet title="Add to this shop" onClose={() => setAdding(false)}>
          <div className="sheet-heading">
            <h2>Add to this shop</h2>
            <button className="text-action" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
          <ShoppingComposer
            items={items}
            onChange={(next) => {
              onChange(next)
              setAdding(false)
            }}
          />
        </Sheet>
      )}
    </section>
  )
}
