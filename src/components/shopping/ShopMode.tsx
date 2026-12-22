import { useState } from 'react'
import type { ShoppingItem } from '../../types'
import { Icon, Sheet, SheetClose } from '../Design'
import { ShoppingComposer } from './ShoppingComposer'
import { penOf } from './useCrossedOut'
import { CrossedOut, Quantity } from './Written'

type Props = {
  items: ShoppingItem[]
  /** Items just ticked, still being crossed out. */
  crossed: ReadonlyMap<string, boolean>
  previous: Set<string>
  onChange: (next: ShoppingItem[]) => void
  onToggle: (id: string, bought: boolean) => void
  onExit: () => void
}

export function ShopMode({
  items,
  crossed,
  previous,
  onChange,
  onToggle,
  onExit,
}: Props) {
  const [adding, setAdding] = useState(false)
  const remaining = items.filter((item) => !item.purchased)
  const listed = items.filter((item) => !item.purchased || crossed.has(item.id))
  const basket = items.filter(
    (item) => item.purchased && !previous.has(item.id),
  )
  const total = basket.length + remaining.length
  const row = (item: ShoppingItem) => (
    <li
      data-shop-row=""
      data-pen={penOf(item.id)}
      className={item.purchased && crossed.has(item.id) ? 'just-in' : undefined}
      key={item.id}
    >
      <button
        className="trip-item"
        aria-pressed={item.purchased}
        onClick={() => onToggle(item.id, !item.purchased)}
      >
        <span className={'check-item' + (item.purchased ? ' bought' : '')}>
          <span>{item.purchased && <Icon name="check" size={18} />}</span>
        </span>
        <span className="trip-word">
          <b className={item.purchased ? 'struck' : undefined}>{item.name}</b>{' '}
          <Quantity as="span" value={item.quantity} />
        </span>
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
            className="trip-add"
            data-add-here=""
            onClick={() => setAdding(true)}
          >
            <Icon name="plus" size={18} />
            Add item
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
      {listed.length > 0 && (
        <ul className="panel trip-list" aria-label="To buy">
          {listed.map((item) =>
            item.purchased ? (
              <CrossedOut
                key={item.id}
                item={item}
                closing={!!crossed.get(item.id)}
              />
            ) : (
              row(item)
            ),
          )}
        </ul>
      )}
      {!remaining.length && (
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
            <SheetClose>Cancel</SheetClose>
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
