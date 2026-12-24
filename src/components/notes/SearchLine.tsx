import type { Ref } from 'react'
import { Icon } from '../Design'

/** Takes the place of the heading while something is looked for. */
export function SearchLine({
  field,
  find,
  onFind,
  onClose,
}: {
  field: Ref<HTMLInputElement>
  find: string
  onFind: (find: string) => void
  onClose: () => void
}) {
  return (
    <div className="contents-head" data-looking="">
      <Icon name="search" />
      <input
        ref={field}
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        aria-label="Search your notes"
        placeholder="A word, a name or a month"
        value={find}
        onChange={(e) => onFind(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          // What was found is there already. This puts the keyboard away.
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
      <button onClick={onClose}>Close</button>
    </div>
  )
}
