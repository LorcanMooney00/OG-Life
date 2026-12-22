type Row = { id: string }
type RowChange<T extends Row> = { prev: T[]; next: T[] }

/** Apply a change to any list that may contain the same rows. */
export function applyChange<T extends Row>(
  rows: T[],
  { prev, next }: RowChange<T>,
): T[] {
  const incoming = new Map(next.map((row) => [row.id, row]))
  const removed = new Set(
    prev.filter((row) => !incoming.has(row.id)).map((row) => row.id),
  )
  const kept = rows
    .filter((row) => !removed.has(row.id))
    .map((row) => {
      const edited = incoming.get(row.id)
      incoming.delete(row.id)
      return edited ?? row
    })
  return [...kept, ...incoming.values()]
}

export function invertChange<C extends { prev: unknown[]; next: unknown[] }>(
  change: C,
): C {
  return { ...change, prev: change.next, next: change.prev }
}
