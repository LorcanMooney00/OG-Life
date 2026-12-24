import { useMemo, useState } from 'react'
import { eachOnce, nameKey, toGet } from '../../lib/shopping/list'
import type { ShoppingItem } from '../../types'

/** So many that were used last and are not on the list. The rest is folded. */
const FIRST = 40

const keyOf = ({ name }: ShoppingItem) => nameKey(name)

/** What is known from before and not on the list. */
export function oldWords(items: ShoppingItem[]) {
  const listed = new Set(toGet(items).map(keyOf))
  return items.filter((item) => !listed.has(keyOf(item)))
}

/**
 * The words there are to circle. Which ones stay folded away is settled when the
 * page opens and only ever gets less, so no tap makes a word come or go.
 */
export function useWords(items: ShoppingItem[]) {
  const words = useMemo(() => eachOnce(items), [items])
  const [folded, setFolded] = useState<ReadonlySet<string>>(
    () => new Set(eachOnce(oldWords(items)).slice(FIRST).map(keyOf)),
  )
  const back = words.filter((w) => !w.purchased && folded.has(keyOf(w)))
  if (back.length) {
    const rest = new Set(folded)
    for (const word of back) rest.delete(keyOf(word))
    setFolded(rest)
  }
  const shown = useMemo(
    () => words.filter((word) => !folded.has(keyOf(word))),
    [words, folded],
  )
  return {
    words: shown,
    all: words.length,
    unfold: () => setFolded(new Set()),
  }
}
