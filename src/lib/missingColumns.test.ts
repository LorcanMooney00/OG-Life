import { expect, it, vi } from 'vitest'
import { mayBeMissing } from './missingColumns'

const noColumn = (name: string) => ({
  code: 'PGRST204',
  message: `Could not find the '${name}' column of 'things' in the schema cache`,
})
/** A table that refuses the columns it doesn't have, one at a time. */
const table = (...missing: string[]) =>
  vi.fn(async (rows: object[]) => {
    const name = missing.find((name) => rows.some((row) => name in row))
    return { error: name ? noColumn(name) : null }
  })
const sent = (send: ReturnType<typeof table>) =>
  send.mock.calls.map(([rows]) => rows)

it('leaves out what is missing, column by column, and remembers it', async () => {
  const columns = mayBeMissing('colour', 'size')
  const send = table('colour', 'size')
  const row = { name: 'a', colour: 'red', size: 3 }
  expect(await columns.save([row], send)).toBeNull()
  expect(sent(send)).toEqual([[row], [{ name: 'a', size: 3 }], [{ name: 'a' }]])
  await columns.save([row, { name: 'b', size: null }], send)
  expect(send).toHaveBeenLastCalledWith([{ name: 'a' }, { name: 'b' }])
  expect(send).toHaveBeenCalledTimes(4)
})

it('sends nothing when nothing is left', async () => {
  const columns = mayBeMissing('colour')
  const send = table('colour')
  expect(await columns.save([{ colour: 'red' }], send)).toBeNull()
  expect(await columns.save([{ colour: 'blue' }], send)).toBeNull()
  expect(await columns.save([{}], send)).toBeNull()
  expect(send).toHaveBeenCalledTimes(1)
})

it('understands Postgres as well, and leaves out only what it names', async () => {
  const columns = mayBeMissing('colour', 'size')
  const refused = {
    code: '42703',
    message: 'column "size" of relation "things" does not exist',
  }
  const send = vi
    .fn()
    .mockResolvedValueOnce({ error: refused })
    .mockResolvedValue({ error: null })
  await columns.save([{ colour: 'red', size: 3 }], send)
  expect(send).toHaveBeenLastCalledWith([{ colour: 'red' }])
})

it.each([
  ['a column it cannot do without', noColumn('name')],
  ['another reason', { code: '23514', message: 'colour is not allowed' }],
  ['no signal', { message: 'TypeError: Failed to fetch' }],
])('passes on an error about %s, and tries once', async (_, error) => {
  const columns = mayBeMissing('colour')
  const send = vi.fn().mockResolvedValue({ error })
  const row = { name: 'a', colour: 'red' }
  expect(await columns.save([row], send)).toBe(error)
  expect(send).toHaveBeenCalledTimes(1)
  await columns.save([row], send)
  expect(send).toHaveBeenLastCalledWith([row])
})

it('gives up if it is refused again without that column', async () => {
  // Something inside the database can ask for it too.
  const send = vi.fn().mockResolvedValue({ error: noColumn('colour') })
  const row = { name: 'a', colour: 'red' }
  expect(await mayBeMissing('colour').save([row], send)).toEqual(
    noColumn('colour'),
  )
  expect(send).toHaveBeenCalledTimes(2)
})

it('goes by what a loaded row has, also when that changes', async () => {
  const columns = mayBeMissing('colour')
  const send = table()
  const row = { name: 'a', colour: 'red' }
  // An empty list says nothing about its columns.
  columns.learnFrom(undefined)
  await columns.save([row], send)
  expect(send).toHaveBeenLastCalledWith([row])
  columns.learnFrom({ name: 'b' })
  await columns.save([row], send)
  expect(send).toHaveBeenLastCalledWith([{ name: 'a' }])
  columns.learnFrom({ name: 'b', colour: null })
  await columns.save([row], send)
  expect(send).toHaveBeenLastCalledWith([row])
})
