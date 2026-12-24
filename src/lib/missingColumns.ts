type Row = Record<string, unknown>
type Refusal = { code?: string; message?: string } | null

/** Postgres SQLSTATE 42703 = `undefined_column`. PostgREST also surfaces this
 * inside `error.message`. */
export function isMissingColumnError(err: Refusal, column: string): boolean {
  if (!err) return false
  if (err.code === '42703') return true
  return (
    new RegExp(column).test(err.message ?? '') &&
    /does not exist|could not find/i.test(err.message ?? '')
  )
}

/**
 * Columns that a table may not have yet, because its owner adds them by hand and
 * the app can be there first. What there is no column for is left out, and the
 * rest is saved all the same.
 */
export function mayBeMissing(...columns: string[]) {
  const missing = new Set<string>()
  const known = (row: Row) =>
    Object.fromEntries(
      Object.entries(row).filter(([column]) => !missing.has(column)),
    )
  return {
    /** A row as it was loaded has every column, also one added since. */
    learnFrom(row?: object) {
      if (!row) return
      for (const column of columns)
        if (column in row) missing.delete(column)
        else missing.add(column)
    },
    /** Gives the error, if there is one. A row with nothing left isn't sent. */
    async save(
      rows: Row[],
      send: (rows: Row[]) => PromiseLike<{ error: Refusal }>,
    ): Promise<Refusal> {
      for (;;) {
        const left = rows.map(known).filter((row) => Object.keys(row).length)
        if (!left.length) return null
        const { error } = await send(left)
        // It names one at a time, and only these may be left out.
        const column = columns.find(
          (name) =>
            !missing.has(name) &&
            error?.message?.includes(name) &&
            isMissingColumnError(error, name),
        )
        if (!column) return error
        missing.add(column)
      }
    },
  }
}
